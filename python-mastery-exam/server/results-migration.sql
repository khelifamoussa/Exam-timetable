alter table public.pme_admissions add column questions jsonb not null default '[]', add column grade jsonb, add column release_at timestamptz, add column review_allowed boolean not null default false, add column review_requested boolean not null default false;
alter table public.pme_event_staff add column role text not null default 'invigilator' check(role in ('teacher','invigilator'));
create function public.pme_grade(qs jsonb,ans jsonb) returns jsonb language plpgsql immutable security invoker set search_path='' as $$
declare q jsonb;r jsonb;item jsonb;items jsonb:='[]';details jsonb;points numeric;total numeric:=0;i integer:=0;answer text;hit boolean;
begin
 if jsonb_array_length(qs)=0 then return jsonb_build_object('score',null,'reviewed',false,'method','needs_review','items','[]'::jsonb);end if;
 for q in select value from jsonb_array_elements(qs) loop
  answer:=coalesce(ans->>i::text,'');points:=0;details:='[]';
  for r in select value from jsonb_array_elements(q->'rules') loop
   hit:=answer ~ (r->>'pattern');
   if hit then points:=points+(r->>'points')::numeric;end if;
   details:=details||jsonb_build_array(jsonb_build_object('label',r->>'label','earned',case when hit then (r->>'points')::numeric else 0 end,'max',(r->>'points')::numeric));
  end loop;
  points:=round(least(points,(q->>'p')::numeric),2);total:=total+points;
  items:=items||jsonb_build_array(jsonb_build_object('number',i+1,'score',points,'max',(q->>'p')::numeric,'criteria',details));i:=i+1;
 end loop;
 return jsonb_build_object('score',least(round(total,2),15),'max',15,'items',items,'reviewed',false,'method','rubric');
end $$;
revoke all on function public.pme_grade(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.pme_grade(jsonb,jsonb) to service_role;
create function public.pme_result_trigger() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.state in ('completed','expired','left') then
  if new.release_at is null then new.release_at:=greatest(coalesce(new.deadline,new.finished_at),new.finished_at)+interval '2 hours';end if;
  if new.grade is null or new.answers is distinct from old.answers or new.questions is distinct from old.questions then
   new.grade:=public.pme_grade(new.questions,new.answers);
  end if;
 end if;
 return new;
end $$;
revoke all on function public.pme_result_trigger() from public,anon,authenticated;
grant execute on function public.pme_result_trigger() to service_role;
create trigger pme_results before update on public.pme_admissions for each row execute function public.pme_result_trigger();
update public.pme_admissions set grade=public.pme_grade(questions,answers) where state in ('completed','expired','left');

create or replace function public.pme_admission_command(p_action text,p_event uuid,p_student_key text default null,p_token uuid default null,p_actor uuid default null,p_payload jsonb default '{}',p_email text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.pme_exam_events; a public.pme_admissions; t timestamptz:=clock_timestamp(); result jsonb; owner_access boolean:=false; teacher_access boolean:=false; staff_access boolean:=false; history jsonb; new_items jsonb; total numeric; i integer; v numeric; qmax numeric;
begin
 owner_access:=p_actor is not null and exists(select 1 from public.pme_owners where email=lower(p_email));
 staff_access:=p_actor is not null and (owner_access or exists(select 1 from public.pme_event_staff where email=lower(p_email) and event_id=p_event));
 teacher_access:=p_actor is not null and (owner_access or exists(select 1 from public.pme_event_staff where email=lower(p_email) and event_id=p_event and role='teacher'));
 if p_action='manage_event' then
  if not owner_access then return jsonb_build_object('error','forbidden');end if;
  if (p_payload->>'startsAt')::timestamptz<=t then return jsonb_build_object('error','schedule_in_past');end if;
  insert into public.pme_exam_events(title,room,starts_at,ends_at,enabled,demo)
   values(p_payload->>'title',p_payload->>'room',(p_payload->>'startsAt')::timestamptz,(p_payload->>'startsAt')::timestamptz+interval '30 minutes',true,coalesce((p_payload->>'demo')::boolean,false)) returning * into e;
  if coalesce(p_payload->>'supervisorEmail','')<>'' then
   insert into public.pme_event_staff(event_id,email)values(e.id,lower(trim(p_payload->>'supervisorEmail')));
  end if;
  if coalesce(p_payload->>'teacherEmail','')<>'' then insert into public.pme_event_staff(event_id,email,role)values(e.id,lower(trim(p_payload->>'teacherEmail')),'teacher') on conflict(event_id,email) do update set role='teacher';end if;
  return jsonb_build_object('id',e.id);
 end if;
 if p_action='staff_events' then
  if p_actor is null then return jsonb_build_object('error','forbidden');end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'room',room,'demo',demo,'startsAt',starts_at,'endsAt',ends_at,'checkinAt',starts_at-interval '15 minutes','timezone',timezone) order by starts_at desc),'[]') into result
   from public.pme_exam_events ev where enabled and (owner_access or exists(select 1 from public.pme_event_staff st where st.event_id=ev.id and st.email=lower(p_email)));
  return jsonb_build_object('events',result,'isOwner',owner_access,'serverNow',t);
 end if;
 if p_action='events' then
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'room',room,'demo',demo,'startsAt',starts_at,'endsAt',ends_at,'checkinAt',starts_at-interval '15 minutes','timezone',timezone) order by starts_at),'[]') into result
  from public.pme_exam_events where enabled;
  return jsonb_build_object('events',result,'serverNow',t);
 end if;
 select * into e from public.pme_exam_events where id=p_event and enabled;
 if not found then return jsonb_build_object('error','event_unavailable');end if;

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
   if length(trim(coalesce(p_payload->>'reason','')))<3 or jsonb_typeof(p_payload->'scores') is distinct from 'array' or jsonb_array_length(p_payload->'scores')<>jsonb_array_length(a.questions) or jsonb_array_length(a.questions)<>8 then return jsonb_build_object('error','invalid_grade');end if;
   new_items:='[]';total:=0;
   for i in 0..7 loop
    if jsonb_typeof(p_payload->'scores'->i)<>'number' then return jsonb_build_object('error','invalid_grade');end if;
    v:=(p_payload->'scores'->>i)::numeric;qmax:=(a.questions->i->>'p')::numeric;
    if v<0 or v>qmax then return jsonb_build_object('error','invalid_grade');end if;
    total:=total+v;new_items:=new_items||jsonb_build_array(jsonb_build_object('number',i+1,'score',v,'max',qmax));
   end loop;
   insert into public.pme_admission_audit(admission_id,actor,action,snapshot)values(a.id,p_actor,'grade_changed',jsonb_build_object('previous',a.grade,'scores',p_payload->'scores','reason',left(p_payload->>'reason',1000),'attempt',a.attempt_no));
   update public.pme_admissions set grade=jsonb_build_object('score',round(total,2),'max',15,'items',new_items,'reviewed',true,'method','teacher') where id=a.id returning * into a;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('action',action,'at',happened_at,'actor',actor,'snapshot',snapshot)order by happened_at),'[]') into history from public.pme_admission_audit where admission_id=a.id;
  return jsonb_build_object('id',a.id,'name',a.display_name,'registration',a.registration,'attempt',a.attempt_no,'state',a.state,'answers',a.answers,'questions',a.questions,'grade',a.grade,'releaseAt',a.release_at,'reviewAllowed',a.review_allowed,'history',history,'serverNow',t);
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
  result:=result||jsonb_build_object('score',a.grade->'score','reviewed',a.grade->'reviewed','reviewAllowed',a.review_allowed,'reviewRequested',a.review_requested);
  if a.review_allowed then
   result:=result||jsonb_build_object('answers',a.answers,'points',a.grade->'items','questions',(select jsonb_agg(q-'rules'-'checks'-'ans'-'numeric') from jsonb_array_elements(a.questions)q));
  end if;
  return result;
 end if;
 if p_action in ('roster','approve','retry') then
  if p_actor is null or not (owner_access or exists(select 1 from public.pme_event_staff where email=lower(p_email) and event_id=p_event)) then
   return jsonb_build_object('error','forbidden');
  end if;
  -- Expiration is enforced even without a scheduled worker or a connected student phone.
  update public.pme_admissions set state='expired',finished_at=coalesce(deadline,retry_until,e.ends_at),finish_reason='deadline'
   where event_id=p_event and state in ('active','approved','pending') and t>=coalesce(deadline,retry_until,e.ends_at);
  if p_action='roster' then
   select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',display_name,'registration',registration,'attempt',attempt_no,'state',state,'requestedAt',requested_at,'approvedAt',approved_at,'finishedAt',finished_at,'finishReason',finish_reason,'deadline',deadline,'score',grade->'score','reviewed',grade->'reviewed','releaseAt',release_at,'reviewAllowed',review_allowed,'reviewRequested',review_requested,'mayLeave',state='completed' or t>=coalesce(deadline,retry_until,e.ends_at)) order by requested_at),'[]') into result
   from public.pme_admissions where event_id=p_event;
   return jsonb_build_object('students',result,'serverNow',t,'endsAt',e.ends_at,'isOwner',owner_access,'canGrade',teacher_access,'canRetry',staff_access);
  end if;
  if p_action='retry' then
   if not staff_access then return jsonb_build_object('error','forbidden');end if;
   select * into a from public.pme_admissions where event_id=p_event and id=(p_payload->>'admissionId')::uuid for update;
   if not found then return jsonb_build_object('error','admission_not_found');end if;
   if a.attempt_no>=2 then return jsonb_build_object('error','final_attempt_used');end if;
   if a.state not in ('left','completed','expired') then return jsonb_build_object('error','attempt_not_closed');end if;
   insert into public.pme_admission_audit(admission_id,actor,action,snapshot)values(a.id,p_actor,'final_retry_authorized',to_jsonb(a)-'token');
   update public.pme_admissions set attempt_no=2,token=null,state='approved',approved_at=t,approved_by=p_actor,
    started_at=null,deadline=null,finished_at=null,finish_reason=null,answers='{}',answer_version=0,questions='[]',grade=null,release_at=null,review_allowed=false,review_requested=false,retry_until=t+interval '30 minutes'
    where id=a.id returning * into a;
   return jsonb_build_object('id',a.id,'state',a.state,'attempt',2,'serverNow',t);
  end if;
  if t<e.starts_at-interval '15 minutes' or t>=e.ends_at then return jsonb_build_object('error','outside_admission_window');end if;
  if coalesce((p_payload->>'presentConfirmed')::boolean,false) is not true then return jsonb_build_object('error','presence_confirmation_required');end if;
  select * into a from public.pme_admissions where event_id=p_event and id=(p_payload->>'admissionId')::uuid for update;
  if not found then return jsonb_build_object('error','admission_not_found');end if;
  if a.state<>'pending' then return jsonb_build_object('error','not_pending');end if;
  update public.pme_admissions set state='approved',approved_at=t,approved_by=p_actor where id=a.id returning * into a;
  insert into public.pme_admission_audit(admission_id,actor,action)values(a.id,p_actor,'presence_approved');
 else
  if p_student_key is null or length(p_student_key)<>64 or p_token is null then return jsonb_build_object('error','invalid_identity');end if;
  if p_action='checkin' then
   if t<e.starts_at-interval '15 minutes' then return jsonb_build_object('error','checkin_not_open');end if;
   if t>=e.ends_at and not exists(select 1 from public.pme_admissions where event_id=p_event and student_key=p_student_key and retry_until>t) then return jsonb_build_object('error','exam_ended');end if;
   insert into public.pme_admissions(event_id,student_key,display_name,registration,token)
    values(p_event,p_student_key,left(p_payload->>'name',200),left(p_payload->>'registration',64),p_token)
    on conflict(event_id,student_key) do nothing;
  end if;
  select * into a from public.pme_admissions where event_id=p_event and student_key=p_student_key for update;
  if not found then return jsonb_build_object('error','admission_not_found');end if;
  if a.token is null and a.attempt_no=2 and a.retry_until>t and p_action='checkin' then
   update public.pme_admissions set token=p_token where id=a.id returning * into a;
  end if;
  if a.token is distinct from p_token then return jsonb_build_object('error','account_in_use');end if;
  if t>=coalesce(a.deadline,a.retry_until,e.ends_at) and a.state in ('pending','approved','active') then
   update public.pme_admissions set state='expired',finished_at=coalesce(deadline,retry_until,e.ends_at),finish_reason='deadline' where id=a.id returning * into a;
  end if;
  if p_action='begin' then
   if a.state='approved' and t>=e.starts_at and t<coalesce(a.retry_until,e.ends_at) then
    update public.pme_admissions set state='active',started_at=t,deadline=t+interval '30 minutes',questions=coalesce(p_payload->'variants'->(attempt_no-1),'[]'::jsonb) where id=a.id returning * into a;
    insert into public.pme_admission_audit(admission_id,action)values(a.id,'exam_started');
   elsif a.state<>'active' then return jsonb_build_object('error',case when a.state='approved' then 'not_started' else 'not_approved' end);end if;
  elsif p_action='leave' then
   if a.state in ('pending','approved','active') then
    if jsonb_typeof(p_payload->'answers') is distinct from 'object' or length((p_payload->'answers')::text)>40000 or (p_payload->>'version') is null then return jsonb_build_object('error','invalid_answers');end if;
    update public.pme_admissions set state='completed',finished_at=t,finish_reason='page_left',
     answers=case when (p_payload->>'version')::integer>=answer_version then p_payload->'answers' else answers end,
     answer_version=greatest(answer_version,(p_payload->>'version')::integer) where id=a.id returning * into a;
    insert into public.pme_admission_audit(admission_id,action)values(a.id,'page_left');
   end if;
  elsif p_action='save' then
   if a.state<>'active' then return jsonb_build_object('error','attempt_closed');end if;
   if jsonb_typeof(p_payload->'answers') is distinct from 'object' or length((p_payload->'answers')::text)>40000 or (p_payload->>'version') is null then return jsonb_build_object('error','invalid_answers');end if;
   -- Older delayed requests must never overwrite a newer answer snapshot.
   if (p_payload->>'version')::integer>a.answer_version then
    update public.pme_admissions set answers=p_payload->'answers',answer_version=(p_payload->>'version')::integer where id=a.id returning * into a;
   end if;
  elsif p_action='finish' then
   if a.state='active' then
    if jsonb_typeof(p_payload->'answers') is distinct from 'object' or length((p_payload->'answers')::text)>40000 or (p_payload->>'version') is null then return jsonb_build_object('error','invalid_answers');end if;
    update public.pme_admissions set state='completed',finished_at=t,finish_reason='student_submit',
     answers=case when (p_payload->>'version')::integer>=answer_version then p_payload->'answers' else answers end,
     answer_version=greatest(answer_version,(p_payload->>'version')::integer) where id=a.id returning * into a;
    insert into public.pme_admission_audit(admission_id,action)values(a.id,'student_completed');
   elsif a.state='expired' then null;
   elsif a.state<>'completed' then return jsonb_build_object('error','attempt_closed');end if;
  elsif p_action not in ('checkin','status') then return jsonb_build_object('error','invalid_action');end if;
 end if;
 return jsonb_build_object('id',a.id,'attempt',a.attempt_no,'state',a.state,'approvedAt',a.approved_at,'startsAt',e.starts_at,'endsAt',coalesce(a.deadline,e.ends_at),'startedAt',a.started_at,'serverNow',t,'releaseAt',a.release_at,'questions',case when p_action='begin' and a.state='active' then (select jsonb_agg(q-'rules'-'checks'-'ans'-'numeric') from jsonb_array_elements(a.questions)q) else null end,'mayLeave',a.state='completed' or t>=coalesce(a.deadline,a.retry_until,e.ends_at));
end $$;
revoke all on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) to service_role;
