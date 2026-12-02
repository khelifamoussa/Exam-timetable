-- Standalone supervised exam schema.
create table public.pme_exam_events (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(title) between 1 and 200),
 room text not null check(length(room) between 1 and 200),
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 timezone text not null default 'Africa/Algiers',
 enabled boolean not null default false,
 demo boolean not null default false,
 check(ends_at=starts_at+interval '30 minutes')
);
create table public.pme_invigilators (
 user_id uuid not null references auth.users(id),
 event_id uuid not null references public.pme_exam_events(id),
 primary key(user_id,event_id)
);
create table public.pme_admissions (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.pme_exam_events(id),
 student_key text not null,
 display_name text not null,
 registration text not null,
 token uuid,
 attempt_no smallint not null default 1 check(attempt_no in (1,2)),
 retry_until timestamptz,
 state text not null default 'pending' check(state in ('pending','approved','active','left','completed','expired')),
 requested_at timestamptz not null default now(),
 approved_at timestamptz,
 approved_by uuid references auth.users(id),
 started_at timestamptz,
 deadline timestamptz,
 finished_at timestamptz,
 finish_reason text,
 answers jsonb not null default '{}',
 answer_version integer not null default 0,
 unique(event_id,student_key),unique(token)
);
create table public.pme_admission_audit (
 id bigint generated always as identity primary key,
 admission_id uuid not null references public.pme_admissions(id),
 actor uuid,
 action text not null,
 snapshot jsonb,
 happened_at timestamptz not null default now()
);
create index pme_admission_event_idx on public.pme_admissions(event_id,state);
alter table public.pme_exam_events enable row level security;
alter table public.pme_invigilators enable row level security;
alter table public.pme_admissions enable row level security;
alter table public.pme_admission_audit enable row level security;
revoke all on public.pme_exam_events,public.pme_invigilators,public.pme_admissions,public.pme_admission_audit from anon,authenticated;
grant select,insert,update on public.pme_exam_events,public.pme_invigilators,public.pme_admissions,public.pme_admission_audit to service_role;
grant usage,select on sequence public.pme_admission_audit_id_seq to service_role;

create table public.pme_owners(email text primary key);
create table public.pme_event_staff(event_id uuid not null references public.pme_exam_events(id),email text not null,primary key(event_id,email));
alter table public.pme_owners enable row level security;
alter table public.pme_event_staff enable row level security;
revoke all on public.pme_owners,public.pme_event_staff from anon,authenticated;
grant select,insert,update on public.pme_owners,public.pme_event_staff to service_role;

-- Invoked only by the authenticated server. p_actor comes from verified Supabase Auth, never the request body.
create function public.pme_admission_command(p_action text,p_event uuid,p_student_key text default null,p_token uuid default null,p_actor uuid default null,p_payload jsonb default '{}',p_email text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.pme_exam_events; a public.pme_admissions; t timestamptz:=clock_timestamp(); result jsonb; owner_access boolean:=false;
begin
 owner_access:=p_actor is not null and exists(select 1 from public.pme_owners where email=lower(p_email));
 if p_action='manage_event' then
  if not owner_access then return jsonb_build_object('error','forbidden');end if;
  if (p_payload->>'startsAt')::timestamptz<=t then return jsonb_build_object('error','schedule_in_past');end if;
  insert into public.pme_exam_events(title,room,starts_at,ends_at,enabled,demo)
   values(p_payload->>'title',p_payload->>'room',(p_payload->>'startsAt')::timestamptz,(p_payload->>'startsAt')::timestamptz+interval '30 minutes',true,coalesce((p_payload->>'demo')::boolean,false)) returning * into e;
  if coalesce(p_payload->>'supervisorEmail','')<>'' then
   insert into public.pme_event_staff(event_id,email)values(e.id,lower(trim(p_payload->>'supervisorEmail')));
  end if;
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
  from public.pme_exam_events where enabled and (ends_at>t or exists(select 1 from public.pme_admissions ad where ad.event_id=pme_exam_events.id and ad.retry_until>t));
  return jsonb_build_object('events',result,'serverNow',t);
 end if;
 select * into e from public.pme_exam_events where id=p_event and enabled;
 if not found then return jsonb_build_object('error','event_unavailable');end if;
 if p_action in ('roster','approve','retry') then
  if p_actor is null or not (owner_access or exists(select 1 from public.pme_event_staff where email=lower(p_email) and event_id=p_event)) then
   return jsonb_build_object('error','forbidden');
  end if;
  -- Expiration is enforced even without a scheduled worker or a connected student phone.
  update public.pme_admissions set state='expired',finished_at=coalesce(deadline,retry_until,e.ends_at),finish_reason='deadline'
   where event_id=p_event and state in ('active','approved','pending') and t>=coalesce(deadline,retry_until,e.ends_at);
  if p_action='roster' then
   select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',display_name,'registration',registration,'attempt',attempt_no,'state',state,'requestedAt',requested_at,'approvedAt',approved_at,'finishedAt',finished_at,'finishReason',finish_reason,'deadline',deadline,'mayLeave',state='completed' or t>=coalesce(deadline,retry_until,e.ends_at)) order by requested_at),'[]') into result
   from public.pme_admissions where event_id=p_event;
   return jsonb_build_object('students',result,'serverNow',t,'endsAt',e.ends_at,'isOwner',owner_access);
  end if;
  if p_action='retry' then
   if not owner_access then return jsonb_build_object('error','forbidden');end if;
   select * into a from public.pme_admissions where event_id=p_event and id=(p_payload->>'admissionId')::uuid for update;
   if not found then return jsonb_build_object('error','admission_not_found');end if;
   if a.attempt_no>=2 then return jsonb_build_object('error','final_attempt_used');end if;
   if a.state not in ('left','completed','expired') then return jsonb_build_object('error','attempt_not_closed');end if;
   insert into public.pme_admission_audit(admission_id,actor,action,snapshot)values(a.id,p_actor,'final_retry_authorized',to_jsonb(a)-'token');
   update public.pme_admissions set attempt_no=2,token=null,state='approved',approved_at=t,approved_by=p_actor,
    started_at=null,deadline=null,finished_at=null,finish_reason=null,answers='{}',answer_version=0,retry_until=t+interval '30 minutes'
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
    update public.pme_admissions set state='active',started_at=t,deadline=t+interval '30 minutes' where id=a.id returning * into a;
    insert into public.pme_admission_audit(admission_id,action)values(a.id,'exam_started');
   elsif a.state<>'active' then return jsonb_build_object('error',case when a.state='approved' then 'not_started' else 'not_approved' end);end if;
  elsif p_action='leave' then
   if a.state in ('pending','approved','active') then
    if jsonb_typeof(p_payload->'answers') is distinct from 'object' or length((p_payload->'answers')::text)>40000 or (p_payload->>'version') is null then return jsonb_build_object('error','invalid_answers');end if;
    update public.pme_admissions set state='left',finished_at=t,finish_reason='page_left',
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
   elsif a.state='expired' then
    -- Preserve a delayed final snapshot without reopening an expired attempt or claiming early completion.
    if jsonb_typeof(p_payload->'answers')='object' and length((p_payload->'answers')::text)<=40000 and (p_payload->>'version')::integer>a.answer_version then
     update public.pme_admissions set answers=p_payload->'answers',answer_version=(p_payload->>'version')::integer where id=a.id returning * into a;
    end if;
   elsif a.state<>'completed' then return jsonb_build_object('error','attempt_closed');end if;
  elsif p_action not in ('checkin','status') then return jsonb_build_object('error','invalid_action');end if;
 end if;
 return jsonb_build_object('id',a.id,'attempt',a.attempt_no,'state',a.state,'approvedAt',a.approved_at,'startsAt',e.starts_at,'endsAt',coalesce(a.deadline,e.ends_at),'startedAt',a.started_at,'serverNow',t,'mayLeave',a.state='completed' or t>=coalesce(a.deadline,a.retry_until,e.ends_at));
end $$;
revoke all on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) to service_role;
