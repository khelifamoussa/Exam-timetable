-- Additive migration. Existing events default to the legacy assessment and retain their grades.
alter table public.pme_exam_events drop constraint pme_exam_events_check;
alter table public.pme_exam_events
  add column assessment jsonb,
  add column staff_topic uuid not null default gen_random_uuid(),
  add constraint pme_event_window check (ends_at > starts_at and (assessment is not null or ends_at=starts_at+interval '30 minutes'));
alter table public.pme_admissions drop constraint pme_admissions_attempt_no_check;
alter table public.pme_admissions
  alter column attempt_no type integer,
  add constraint pme_positive_attempt check (attempt_no > 0),
  add column attempt_id uuid not null default gen_random_uuid(),
  add column duration_override integer check (duration_override between 1 and 240),
  add column saved_at timestamptz,
  add column cohort jsonb not null default '{}',
  add column runs jsonb not null default '{}',
  add column grade_note text,
  add constraint pme_attempt_id_unique unique (attempt_id);
create index pme_audit_admission_time on public.pme_admission_audit(admission_id, happened_at);
create index pme_admission_live_deadline on public.pme_admissions(deadline)
  where state in ('active','approved','pending');

create table public.pme_grade_jobs (
  attempt_id uuid primary key,
  admission_id uuid not null references public.pme_admissions(id),
  enqueued_at timestamptz not null default clock_timestamp(),
  lease_id uuid,
  leased_until timestamptz,
  tries integer not null default 0,
  finished_at timestamptz,
  failed boolean not null default false
);
alter table public.pme_grade_jobs enable row level security;
revoke all on public.pme_grade_jobs from public,anon,authenticated;
grant select,insert,update on public.pme_grade_jobs to service_role;
create index pme_grade_job_available on public.pme_grade_jobs(enqueued_at) where finished_at is null;

create function public.pme_valid_assessment(cfg jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
begin
  if jsonb_typeof(cfg) is distinct from 'object' or
     jsonb_typeof(cfg->'exercises') is distinct from 'array' or jsonb_array_length(cfg->'exercises') <> 2 or
     jsonb_typeof(cfg->'marks') is distinct from 'array' or jsonb_array_length(cfg->'marks') <> 2 or
     jsonb_typeof(cfg->'marks'->0) is distinct from 'number' or
     jsonb_typeof(cfg->'marks'->1) is distinct from 'number' then return false; end if;
  return coalesce(
    cfg->>'duration' ~ '^[1-9][0-9]{0,2}$' and (cfg->>'duration')::int between 1 and 240 and
    cfg->>'checkin' ~ '^[1-9][0-9]{0,2}$' and (cfg->>'checkin')::int between 1 and 120 and
    cfg->>'attempts' ~ '^[1-9][0-9]?$' and (cfg->>'attempts')::int between 1 and 20 and
    cfg->>'releaseDelay' ~ '^[0-9]{1,5}$' and (cfg->>'releaseDelay')::int between 0 and 10080 and
    length(coalesce(cfg->>'specialty','')) <= 100 and length(coalesce(cfg->>'group','')) <= 40 and
    cfg->'exercises'->>0 in ('calculator','linear','quadratic','measurements','power','ohm') and
    cfg->'exercises'->>1 in ('calculator','linear','quadratic','measurements','power','ohm') and
    cfg->'exercises'->>0 <> cfg->'exercises'->>1 and
    (cfg->'marks'->>0)::numeric between 0.01 and 19.99 and
    (cfg->'marks'->>1)::numeric between 0.01 and 19.99 and
    round((cfg->'marks'->>0)::numeric,2)=(cfg->'marks'->>0)::numeric and
    round((cfg->'marks'->>1)::numeric,2)=(cfg->'marks'->>1)::numeric and
    (cfg->'marks'->>0)::numeric+(cfg->'marks'->>1)::numeric=20,
  false);
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end $$;

create function public.pme_question_projection(qs jsonb) returns jsonb
language sql immutable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(value - array['rules','checks','ans','numeric','tests','solution'] order by ord),'[]')
  from jsonb_array_elements(qs) with ordinality as q(value,ord)
$$;

create or replace function public.pme_result_trigger() returns trigger
language plpgsql security invoker set search_path='' as $$
declare cfg jsonb;
begin
  if new.state not in ('completed','expired','left') then return new; end if;
  select assessment into cfg from public.pme_exam_events where id=new.event_id;
  if new.release_at is null then
    new.release_at := greatest(coalesce(new.deadline,new.finished_at),new.finished_at)
      + make_interval(mins => coalesce((cfg->>'releaseDelay')::integer,120));
  end if;
  if new.grade is null or new.answers is distinct from old.answers or new.questions is distinct from old.questions then
    if cfg is null then
      new.grade := public.pme_grade(new.questions,new.answers);
    elsif jsonb_array_length(new.questions)=0 then
      new.grade := jsonb_build_object('score',null,'max',20,'method','no_attempt','reviewed',false,'items','[]'::jsonb);
    else
      new.grade := jsonb_build_object('score',null,'max',20,'method','pending','reviewed',false,'items','[]'::jsonb);
      insert into public.pme_grade_jobs(attempt_id,admission_id)
        values(new.attempt_id,new.id) on conflict(attempt_id) do nothing;
    end if;
  end if;
  return new;
end $$;

-- Broadcast only a wake-up signal. Every read controls access in the admission RPC.
-- Never put identity, timestamps, submission state, or marks in a Realtime payload.
create function public.pme_notify_admissions() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if tg_op = 'INSERT' or new.state is distinct from old.state or new.grade is distinct from old.grade or new.deadline is distinct from old.deadline then
    begin
      if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
        perform realtime.send('{}'::jsonb,'changed','pme-attempt:' || new.attempt_id,false);
        perform realtime.send('{}'::jsonb,'changed','pme-staff:' || (select staff_topic from public.pme_exam_events where id=new.event_id),false);
      end if;
    exception when others then
      -- Clients keep polling when the optional notification service is unavailable.
      raise log 'PME Realtime notification unavailable (%)', SQLSTATE;
    end;
  end if;
  return new;
end $$;
create trigger pme_notify after insert or update on public.pme_admissions
  for each row execute function public.pme_notify_admissions();

create function public.pme_claim_grade() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare job public.pme_grade_jobs;
begin
  update public.pme_admissions a set state='expired',finished_at=a.deadline,finish_reason='deadline'
  where a.id in (
    select id from public.pme_admissions
    where state='active' and deadline<=clock_timestamp() order by deadline limit 100 for update skip locked
  );
  with abandoned as (
    update public.pme_grade_jobs set finished_at=clock_timestamp(),failed=true
      where finished_at is null and tries>=3 and leased_until<clock_timestamp()
      returning attempt_id
  ) update public.pme_admissions set grade=jsonb_build_object('score',null,'max',20,'method','needs_review','reviewed',false,'items','[]'::jsonb)
    where attempt_id in (select attempt_id from abandoned) and grade->>'method'='pending';
  select j.* into job from public.pme_grade_jobs j join public.pme_admissions a on a.attempt_id=j.attempt_id
  where j.finished_at is null and j.tries < 3 and (j.leased_until is null or j.leased_until < clock_timestamp())
  order by j.enqueued_at limit 1 for update of j skip locked;
  if not found then return null; end if;
  update public.pme_grade_jobs set lease_id=gen_random_uuid(),leased_until=clock_timestamp()+interval '3 minutes',tries=tries+1
  where attempt_id=job.attempt_id returning * into job;
  return (select jsonb_build_object('attemptId',a.attempt_id,'lease',job.lease_id,'answers',a.answers,'questions',a.questions)
          from public.pme_admissions a where a.attempt_id=job.attempt_id);
end $$;

create function public.pme_complete_grade(p_attempt uuid,p_lease uuid,p_grade jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
declare job public.pme_grade_jobs;
begin
  select * into job from public.pme_grade_jobs where attempt_id=p_attempt and lease_id=p_lease and finished_at is null for update;
  if not found then return false; end if;
  if p_grade is null and job.tries < 3 then
    update public.pme_grade_jobs set leased_until=clock_timestamp()+interval '20 seconds',lease_id=null where attempt_id=p_attempt;
    return true;
  end if;
  update public.pme_grade_jobs set finished_at=clock_timestamp(),failed=p_grade is null where attempt_id=p_attempt;
  update public.pme_admissions set grade=coalesce(p_grade,jsonb_build_object('score',null,'max',20,'method','needs_review','reviewed',false,'items','[]'::jsonb))
    where attempt_id=p_attempt and grade->>'method'='pending';
  insert into public.pme_admission_audit(admission_id,action,snapshot)
    values(job.admission_id,case when p_grade is null then 'grading_failed' else 'auto_graded' end,jsonb_build_object('attemptId',p_attempt));
  return true;
end $$;

revoke all on function public.pme_valid_assessment(jsonb),public.pme_question_projection(jsonb),public.pme_notify_admissions(),public.pme_claim_grade(),public.pme_complete_grade(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pme_valid_assessment(jsonb),public.pme_question_projection(jsonb),public.pme_notify_admissions(),public.pme_claim_grade(),public.pme_complete_grade(uuid,uuid,jsonb) to service_role;

create or replace function public.pme_admission_command(p_action text,p_event uuid,p_student_key text default null,p_token uuid default null,p_actor uuid default null,p_payload jsonb default '{}',p_email text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.pme_exam_events; a public.pme_admissions; t timestamptz:=clock_timestamp(); result jsonb; owner_access boolean:=false; teacher_access boolean:=false; staff_access boolean:=false; history jsonb; new_items jsonb; total numeric; i integer; v numeric; qmax numeric; grade_max numeric; cfg jsonb; opens timestamptz; duration integer;
begin
 owner_access:=p_actor is not null and exists(select 1 from public.pme_owners where email=lower(p_email));
 staff_access:=p_actor is not null and (owner_access or exists(select 1 from public.pme_event_staff where email=lower(p_email) and event_id=p_event));
 teacher_access:=p_actor is not null and (owner_access or exists(select 1 from public.pme_event_staff where email=lower(p_email) and event_id=p_event and role='teacher'));
 if p_action='manage_event' then
  if not owner_access then return jsonb_build_object('error','forbidden');end if;
  if (p_payload->>'startsAt')::timestamptz<=t then return jsonb_build_object('error','schedule_in_past');end if;
  cfg:=p_payload->'assessment';
  if cfg is not null and not public.pme_valid_assessment(cfg) then return jsonb_build_object('error','invalid_assessment');end if;
  insert into public.pme_exam_events(title,room,starts_at,ends_at,enabled,demo,assessment)
   values(p_payload->>'title',p_payload->>'room',(p_payload->>'startsAt')::timestamptz,
     (p_payload->>'startsAt')::timestamptz+make_interval(mins=>coalesce((cfg->>'duration')::integer,30)),
     true,coalesce((p_payload->>'demo')::boolean,false),cfg) returning * into e;
  if coalesce(p_payload->>'supervisorEmail','')<>'' then
   insert into public.pme_event_staff(event_id,email)values(e.id,lower(trim(p_payload->>'supervisorEmail')));
  end if;
  if coalesce(p_payload->>'teacherEmail','')<>'' then insert into public.pme_event_staff(event_id,email,role)values(e.id,lower(trim(p_payload->>'teacherEmail')),'teacher') on conflict(event_id,email) do update set role='teacher';end if;
  return jsonb_build_object('id',e.id);
 end if;
 if p_action='staff_events' then
  if p_actor is null then return jsonb_build_object('error','forbidden');end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'room',room,'demo',demo,'startsAt',starts_at,'endsAt',ends_at,'checkinAt',starts_at-make_interval(mins=>coalesce((assessment->>'checkin')::integer,15)),'timezone',timezone,'duration',coalesce((assessment->>'duration')::integer,30),'assessment',assessment,'staffTopic',staff_topic) order by starts_at desc),'[]') into result
   from public.pme_exam_events ev where enabled and (owner_access or exists(select 1 from public.pme_event_staff st where st.event_id=ev.id and st.email=lower(p_email)));
  return jsonb_build_object('events',result,'isOwner',owner_access,'serverNow',t);
 end if;
 if p_action='events' then
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'room',room,'demo',demo,'startsAt',starts_at,'endsAt',ends_at,'checkinAt',starts_at-make_interval(mins=>coalesce((assessment->>'checkin')::integer,15)),'timezone',timezone,'duration',coalesce((assessment->>'duration')::integer,30),'assessment',assessment) order by starts_at),'[]') into result
  from public.pme_exam_events where enabled;
  return jsonb_build_object('events',result,'serverNow',t);
 end if;
 select * into e from public.pme_exam_events where id=p_event and enabled;
 if not found then return jsonb_build_object('error','event_unavailable');end if;
 cfg:=e.assessment;
 opens:=e.starts_at-make_interval(mins=>coalesce((cfg->>'checkin')::integer,15));
 duration:=coalesce((cfg->>'duration')::integer,30);

 if p_action='edit_event' then
  if not teacher_access then return jsonb_build_object('error','forbidden');end if;
  cfg:=p_payload->'assessment';
  if not public.pme_valid_assessment(cfg) then return jsonb_build_object('error','invalid_assessment');end if;
  update public.pme_exam_events set title=p_payload->>'title',room=p_payload->>'room',
    starts_at=(p_payload->>'startsAt')::timestamptz,
    ends_at=(p_payload->>'startsAt')::timestamptz+make_interval(mins=>(cfg->>'duration')::integer),assessment=cfg
    where id=p_event and clock_timestamp()<starts_at and (p_payload->>'startsAt')::timestamptz>clock_timestamp()
      and not exists(select 1 from public.pme_admissions where event_id=p_event);
  return case when found then jsonb_build_object('ok',true) else jsonb_build_object('error','schedule_locked') end;
 end if;
 if p_action='add_time' then
  if not teacher_access then return jsonb_build_object('error','forbidden');end if;
  if coalesce(p_payload->>'minutes','') !~ '^[1-9][0-9]?$' or
     (p_payload->>'minutes')::int>60 or length(trim(coalesce(p_payload->>'reason','')))<3 then
    return jsonb_build_object('error','invalid_extension');
  end if;
  select * into a from public.pme_admissions where event_id=p_event and id=(p_payload->>'admissionId')::uuid for update;
  if not found or a.state not in ('pending','approved','active') or (a.deadline is not null and a.deadline<=clock_timestamp()) then
    return jsonb_build_object('error','attempt_closed');
  end if;
  update public.pme_admissions set duration_override=coalesce(duration_override,duration)+(p_payload->>'minutes')::int,
    deadline=deadline+make_interval(mins=>(p_payload->>'minutes')::int)
    where id=a.id and coalesce(duration_override,duration)+(p_payload->>'minutes')::int <=240;
  if not found then return jsonb_build_object('error','invalid_extension');end if;
  insert into public.pme_admission_audit(admission_id,actor,action,snapshot)
    values(a.id,p_actor,'time_extended',jsonb_build_object('attemptId',a.attempt_id,'minutes',p_payload->'minutes','reason',left(p_payload->>'reason',1000)));
  return jsonb_build_object('ok',true);
 end if;

 if p_action='analytics' then
  if not teacher_access then return jsonb_build_object('error','forbidden');end if;
  with exercise_stats as (
    select items.position as i, count(*) as graded, round(avg((item->>'score')::numeric/nullif((item->>'max')::numeric,0))*100,1) as average
    from public.pme_admissions,
    lateral jsonb_array_elements(coalesce(grade->'items','[]')) with ordinality as items(item,position)
    where event_id=p_event and grade->>'score' is not null group by items.position
  ), errors as (
    select criterion->>'verdict' as verdict, count(*) as count
    from public.pme_admissions,
    lateral jsonb_array_elements(coalesce(grade->'items','[]')) as items(item),
    lateral jsonb_array_elements(coalesce(item->'criteria','[]')) as criteria(criterion)
    where event_id=p_event and criterion->>'verdict' not in ('passed','blank') group by criterion->>'verdict'
  )
  select jsonb_build_object('exercises',(select coalesce(jsonb_agg(to_jsonb(exercise_stats) order by exercise_stats.i),'[]') from exercise_stats),
    'errors',(select coalesce(jsonb_agg(to_jsonb(errors) order by errors.count desc),'[]') from errors)) into result;
  return result;
 end if;
 if p_action='assign_teacher' then
  if not owner_access then return jsonb_build_object('error','forbidden');end if;
  if coalesce(p_payload->>'email','') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then return jsonb_build_object('error','invalid_email');end if;
  insert into public.pme_event_staff(event_id,email,role)values(p_event,lower(trim(p_payload->>'email')),'teacher') on conflict(event_id,email)do update set role='teacher';
  return jsonb_build_object('ok',true);
 end if;
 if p_action in ('details','set_grade','set_review') then
  if not teacher_access then return jsonb_build_object('error','forbidden');end if;
  select * into a from public.pme_admissions where event_id=p_event and id=(p_payload->>'admissionId')::uuid for update;
  if not found then return jsonb_build_object('error','admission_not_found');end if;
  if a.state not in ('completed','expired','left') then return jsonb_build_object('error','not_completed');end if;
  if p_action='set_review' then
   if t<a.release_at then return jsonb_build_object('error','release_not_due');end if;
   update public.pme_admissions set review_allowed=coalesce((p_payload->>'allowed')::boolean,false) where id=a.id returning * into a;
   insert into public.pme_admission_audit(admission_id,actor,action,snapshot)values(a.id,p_actor,'review_permission',jsonb_build_object('allowed',a.review_allowed,'attempt',a.attempt_no));
  elsif p_action='set_grade' then
   if length(trim(coalesce(p_payload->>'reason','')))<3 or jsonb_typeof(p_payload->'scores') is distinct from 'array' or jsonb_array_length(p_payload->'scores')<>jsonb_array_length(a.questions) or jsonb_array_length(a.questions)=0 then return jsonb_build_object('error','invalid_grade');end if;
   new_items:='[]';total:=0; grade_max:=0;
   for i in 0..jsonb_array_length(a.questions)-1 loop
    if jsonb_typeof(p_payload->'scores'->i)<>'number' then return jsonb_build_object('error','invalid_grade');end if;
    v:=(p_payload->'scores'->>i)::numeric;qmax:=(a.questions->i->>'p')::numeric;
    if v<0 or v>qmax then return jsonb_build_object('error','invalid_grade');end if;
    total:=total+v;grade_max:=grade_max+qmax;
    new_items:=new_items||jsonb_build_array(coalesce(a.grade->'items'->i,'{}'::jsonb)||jsonb_build_object('number',i+1,'score',round(v,2),'max',qmax));
   end loop;
   insert into public.pme_admission_audit(admission_id,actor,action,snapshot)values(a.id,p_actor,'grade_changed',jsonb_build_object('previous',a.grade,'scores',p_payload->'scores','reason',left(p_payload->>'reason',1000),'attempt',a.attempt_no));
   update public.pme_admissions set grade=jsonb_build_object('score',round(total,2),'max',grade_max,'items',new_items,'reviewed',true,'method','teacher'),
    grade_note=left(p_payload->>'reason',1000) where id=a.id returning * into a;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('action',action,'at',happened_at,'actor',actor,'snapshot',snapshot)order by happened_at),'[]') into history from public.pme_admission_audit where admission_id=a.id;
  return jsonb_build_object('id',a.id,'name',a.display_name,'registration',a.registration,'attempt',a.attempt_no,'state',a.state,'answers',a.answers,'runs',a.runs,'questions',public.pme_question_projection(a.questions),'grade',a.grade,'gradeNote',a.grade_note,
   'solutions',case when cfg->'showSolution'='true'::jsonb then (select jsonb_agg(q->'solution') from jsonb_array_elements(a.questions)q) else null end,'attemptId',a.attempt_id,'cohort',a.cohort,'eventTitle',e.title,'room',e.room,'startedAt',a.started_at,'finishedAt',a.finished_at,'releaseAt',a.release_at,'reviewAllowed',a.review_allowed,'history',history,'serverNow',t);
 end if;
 if p_action in ('result','request_review') then
  if p_student_key is null or length(p_student_key)<>64 then return jsonb_build_object('error','invalid_identity');end if;
  select * into a from public.pme_admissions where event_id=p_event and student_key=p_student_key for update;
  if not found then return jsonb_build_object('state','not_started','serverNow',t);end if;
  if a.state in ('active','approved','pending') and t>=coalesce(a.deadline,a.retry_until,e.ends_at) then update public.pme_admissions set state='expired',finished_at=coalesce(deadline,retry_until,e.ends_at),finish_reason='deadline' where id=a.id returning * into a;end if;
  if a.state not in ('completed','expired','left') then return jsonb_build_object('state',a.state,'serverNow',t);end if;
  result:=jsonb_build_object('state',a.state,'attempt',a.attempt_no,'releaseAt',a.release_at,'serverNow',t,'released',t>=a.release_at);
  if t<a.release_at then return result;end if;
  if p_action='request_review' then update public.pme_admissions set review_requested=true where id=a.id returning * into a;end if;
  result:=result||jsonb_build_object('score',a.grade->'score','max',a.grade->'max','gradeMethod',a.grade->'method','reviewed',a.grade->'reviewed','reviewAllowed',a.review_allowed,'reviewRequested',a.review_requested);
  if a.review_allowed then
   result:=result||jsonb_build_object('answers',a.answers,'points',(select coalesce(jsonb_agg(
     item - 'criteria' || jsonb_build_object('criteria',(
       select coalesce(jsonb_agg(criterion - array['input','expected','actual','error']), '[]')
       from jsonb_array_elements(coalesce(item->'criteria','[]')) as criteria(criterion)
     )) order by id),'[]') from jsonb_array_elements(coalesce(a.grade->'items','[]')) with ordinality as grades(item,id)),
     'questions',public.pme_question_projection(a.questions),'gradeNote',a.grade_note,
     'solutions',case when cfg->'showSolution'='true'::jsonb then (select jsonb_agg(q->'solution') from jsonb_array_elements(a.questions)q) else null end,'name',a.display_name,'registration',a.registration,'cohort',a.cohort,'eventTitle',e.title,'room',e.room,
     'startedAt',a.started_at,'finishedAt',a.finished_at,'runs',a.runs);
  end if;
  return result;
 end if;
 if p_action in ('roster','approve','approve_many','retry') then
  if p_actor is null or not (owner_access or exists(select 1 from public.pme_event_staff where email=lower(p_email) and event_id=p_event)) then
   return jsonb_build_object('error','forbidden');
  end if;
  -- Expiration is enforced even without a scheduled worker or a connected student phone.
  update public.pme_admissions set state='expired',finished_at=coalesce(deadline,retry_until,e.ends_at),finish_reason='deadline'
   where event_id=p_event and state in ('active','approved','pending') and t>=coalesce(deadline,retry_until,e.ends_at);
  if p_action='roster' then
   select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',display_name,'registration',registration,'attempt',attempt_no,'state',state,'requestedAt',requested_at,'approvedAt',approved_at,'finishedAt',finished_at,'finishReason',finish_reason,'deadline',deadline,'score',grade->'score','max',grade->'max','grading',grade->'method','savedAt',saved_at,
    'cohort',cohort,'attemptId',attempt_id,'startedAt',started_at,'reviewed',grade->'reviewed','releaseAt',release_at,'reviewAllowed',review_allowed,'reviewRequested',review_requested,'mayLeave',state='completed' or t>=coalesce(deadline,retry_until,e.ends_at)) order by requested_at),'[]') into result
   from public.pme_admissions where event_id=p_event;
   return jsonb_build_object('students',result,'serverNow',t,'endsAt',e.ends_at,'isOwner',owner_access,'canGrade',teacher_access,'canRetry',case when cfg is null then staff_access else teacher_access end,
    'assessment',cfg,'duration',duration);
  end if;
  if p_action='retry' then
   if (cfg is null and not staff_access) or (cfg is not null and not teacher_access) then return jsonb_build_object('error','forbidden');end if;
   select * into a from public.pme_admissions where event_id=p_event and id=(p_payload->>'admissionId')::uuid for update;
   if not found then return jsonb_build_object('error','admission_not_found');end if;
   if cfg is null and a.attempt_no>=2 then return jsonb_build_object('error','final_attempt_used');end if;
   if cfg is not null and (length(trim(coalesce(p_payload->>'reason','')))<3 or
      coalesce(p_payload->>'duration','') !~ '^[1-9][0-9]{0,2}$' or
      (p_payload->>'duration')::int not between 1 and 240) then return jsonb_build_object('error','invalid_retry');end if;
   if a.grade->>'method'='pending' and exists (
      select 1 from public.pme_grade_jobs where attempt_id=a.attempt_id and finished_at is null and (tries<3 or leased_until>clock_timestamp())
   ) then return jsonb_build_object('error','grading_pending');end if;
   if a.state not in ('left','completed','expired') then return jsonb_build_object('error','attempt_not_closed');end if;
   insert into public.pme_admission_audit(admission_id,actor,action,snapshot)values(a.id,p_actor,'final_retry_authorized',(to_jsonb(a)-array['token','questions','student_key'])||jsonb_build_object(
     'questions',public.pme_question_projection(a.questions),'reason',left(p_payload->>'reason',1000)));
   update public.pme_admissions set attempt_no=attempt_no+1,attempt_id=gen_random_uuid(),token=null,state='approved',approved_at=t,approved_by=p_actor,
    duration_override=(p_payload->>'duration')::int,saved_at=null,runs='{}',grade_note=null,
    started_at=null,deadline=null,finished_at=null,finish_reason=null,answers='{}',answer_version=0,questions='[]',grade=null,release_at=null,review_allowed=false,review_requested=false,retry_until=t+interval '30 minutes'
    where id=a.id returning * into a;
   return jsonb_build_object('id',a.id,'state',a.state,'attempt',a.attempt_no,'serverNow',t);
  end if;
  if t<opens or t>=e.ends_at then return jsonb_build_object('error','outside_admission_window');end if;
  if coalesce((p_payload->>'presentConfirmed')::boolean,false) is not true then return jsonb_build_object('error','presence_confirmation_required');end if;
  if p_action='approve_many' then
    if jsonb_typeof(p_payload->'admissionIds') is distinct from 'array' or jsonb_array_length(p_payload->'admissionIds')>250 then
      return jsonb_build_object('error','invalid_selection');
    end if;
    with approved as (
      update public.pme_admissions set state='approved',approved_at=t,approved_by=p_actor
      where event_id=p_event and state='pending' and id in (select value::uuid from jsonb_array_elements_text(p_payload->'admissionIds'))
      returning id
    ), audited as (
      insert into public.pme_admission_audit(admission_id,actor,action)
      select id,p_actor,'presence_approved' from approved returning id
    ) select count(*) into i from audited;
    return jsonb_build_object('count',i);
  end if;
  select * into a from public.pme_admissions where event_id=p_event and id=(p_payload->>'admissionId')::uuid for update;
  if not found then return jsonb_build_object('error','admission_not_found');end if;
  if a.state<>'pending' then return jsonb_build_object('error','not_pending');end if;
  update public.pme_admissions set state='approved',approved_at=t,approved_by=p_actor where id=a.id returning * into a;
  insert into public.pme_admission_audit(admission_id,actor,action)values(a.id,p_actor,'presence_approved');
 else
  if p_student_key is null or length(p_student_key)<>64 or p_token is null then return jsonb_build_object('error','invalid_identity');end if;
  if p_action='checkin' then
   if coalesce(length(trim(p_payload->>'name')),0)=0 or coalesce(length(trim(p_payload->>'registration')),0)=0 then
     return jsonb_build_object('error','invalid_identity');
   end if;
   if t<opens then return jsonb_build_object('error','checkin_not_open');end if;
   if t>=e.ends_at and not exists(select 1 from public.pme_admissions where event_id=p_event and student_key=p_student_key and retry_until>t) then return jsonb_build_object('error','exam_ended');end if;
   if not e.demo and ((coalesce(cfg->>'specialty','')<>'' and cfg->>'specialty' is distinct from p_payload->'cohort'->>'specialty') or
     (coalesce(cfg->>'group','')<>'' and cfg->>'group' is distinct from p_payload->'cohort'->>'group')) then
     return jsonb_build_object('error','cohort_mismatch');
   end if;
   insert into public.pme_admissions(event_id,student_key,display_name,registration,token,cohort)
    values(p_event,p_student_key,left(p_payload->>'name',200),left(p_payload->>'registration',64),p_token,coalesce(p_payload->'cohort','{}'))
    on conflict(event_id,student_key) do nothing;
  end if;
  select * into a from public.pme_admissions where event_id=p_event and student_key=p_student_key for update;
  if not found then return jsonb_build_object('error','admission_not_found');end if;
  if a.token is null and a.attempt_no>1 and a.retry_until>t and p_action='checkin' then
   update public.pme_admissions set token=p_token where id=a.id returning * into a;
  end if;
  if a.token is distinct from p_token then return jsonb_build_object('error','account_in_use');end if;
  t:=clock_timestamp();
  if t>=coalesce(a.deadline,a.retry_until,e.ends_at) and a.state in ('pending','approved','active') then
   update public.pme_admissions set state='expired',finished_at=coalesce(deadline,retry_until,e.ends_at),finish_reason='deadline' where id=a.id returning * into a;
  end if;
  if p_action='begin' then
   if a.state='approved' and t>=e.starts_at and t<coalesce(a.retry_until,e.ends_at) then
    if cfg is not null and (
      p_payload->>'attemptId' is distinct from a.attempt_id::text or
      jsonb_typeof(p_payload->'questions') is distinct from 'array' or jsonb_array_length(p_payload->'questions')<>2
    ) then return jsonb_build_object('error','questions_unavailable');end if;
    update public.pme_admissions set state='active',started_at=t,deadline=t+make_interval(mins=>coalesce(a.duration_override,duration)),
      questions=coalesce(p_payload->'questions',p_payload->'variants'->(attempt_no-1),'[]'::jsonb) where id=a.id returning * into a;
    insert into public.pme_admission_audit(admission_id,action)values(a.id,'exam_started');
   elsif a.state<>'active' then return jsonb_build_object('error',case when a.state='approved' then 'not_started' else 'not_approved' end);end if;
  elsif p_action='leave' then
   if a.state='active' or (cfg is null and a.state in ('pending','approved')) then
    if jsonb_typeof(p_payload->'answers') is distinct from 'object' or length((p_payload->'answers')::text)>40000 or (p_payload->>'version') is null then return jsonb_build_object('error','invalid_answers');end if;
    update public.pme_admissions set state=case when cfg is null then 'completed' else 'left' end,finished_at=t,
     finish_reason=case when p_payload->>'reason'='page_hidden' then 'page_hidden' else 'page_left' end,
     answers=case when (p_payload->>'version')::integer>=answer_version then p_payload->'answers' else answers end,
     runs=case when (p_payload->>'version')::integer>=answer_version and jsonb_typeof(p_payload->'runs')='object'
      then p_payload->'runs' else runs end,saved_at=t,
     answer_version=greatest(answer_version,(p_payload->>'version')::integer) where id=a.id returning * into a;
    insert into public.pme_admission_audit(admission_id,action)values(a.id,'page_left');
   end if;
  elsif p_action='save' then
   if a.state<>'active' then return jsonb_build_object('error','attempt_closed');end if;
   if jsonb_typeof(p_payload->'answers') is distinct from 'object' or length((p_payload->'answers')::text)>40000 or (p_payload->>'version') is null then return jsonb_build_object('error','invalid_answers');end if;
   -- Older delayed requests must never overwrite a newer answer snapshot.
   if (p_payload->>'version')::integer>a.answer_version then
    update public.pme_admissions set answers=p_payload->'answers',saved_at=t,
      runs=case when jsonb_typeof(p_payload->'runs')='object' then p_payload->'runs' else runs end,answer_version=(p_payload->>'version')::integer where id=a.id returning * into a;
   end if;
  elsif p_action='finish' then
   if a.state='active' then
    if jsonb_typeof(p_payload->'answers') is distinct from 'object' or length((p_payload->'answers')::text)>40000 or (p_payload->>'version') is null then return jsonb_build_object('error','invalid_answers');end if;
    update public.pme_admissions set state='completed',finished_at=t,finish_reason='student_submit',
     answers=case when (p_payload->>'version')::integer>=answer_version then p_payload->'answers' else answers end,
     runs=case when (p_payload->>'version')::integer>=answer_version and jsonb_typeof(p_payload->'runs')='object'
      then p_payload->'runs' else runs end,saved_at=t,
     answer_version=greatest(answer_version,(p_payload->>'version')::integer) where id=a.id returning * into a;
    insert into public.pme_admission_audit(admission_id,action)values(a.id,'student_completed');
   elsif a.state='expired' then null;
   elsif a.state<>'completed' then return jsonb_build_object('error','attempt_closed');end if;
  elsif p_action not in ('checkin','status') then return jsonb_build_object('error','invalid_action');end if;
 end if;
 return jsonb_build_object('id',a.id,'attemptId',a.attempt_id,'attempt',a.attempt_no,'state',a.state,
  'approvedAt',a.approved_at,'startsAt',e.starts_at,'endsAt',coalesce(a.deadline,e.ends_at),
  'duration',coalesce(a.duration_override,duration),'startedAt',a.started_at,'serverNow',t,
  'releaseAt',a.release_at,'savedAt',a.saved_at,'version',a.answer_version,'assessment',cfg,
  'questions',case when p_action='begin' and a.state='active' then public.pme_question_projection(a.questions) else null end,
  'mayLeave',a.state='completed' or t>=coalesce(a.deadline,a.retry_until,e.ends_at));
end $$;
revoke all on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) to service_role;
