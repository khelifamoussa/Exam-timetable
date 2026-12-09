alter table public.pme_exam_events add column assigned_seats boolean not null default false;
alter function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) rename to pme_admission_previous;

create function public.pme_admission_command(p_action text,p_event uuid,p_student_key text default null,p_token uuid default null,p_actor uuid default null,p_payload jsonb default '{}',p_email text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.pme_exam_events; a public.pme_admissions; r jsonb; change text:=p_payload->>'operation';
 shift interval; new_start timestamptz; t timestamptz;
begin
 if p_action='manage_event' and change is not null then
  if p_actor is null or not (exists(select 1 from public.pme_owners where email=lower(p_email)) or
    exists(select 1 from public.pme_event_staff where email=lower(p_email) and event_id=p_event and role='teacher')) then
   return jsonb_build_object('error','forbidden');
  end if;
  select * into e from public.pme_exam_events where id=p_event and enabled for update;
  t:=clock_timestamp();
  if not found or e.ends_at<=t then return jsonb_build_object('error','exam_ended');end if;
  if change='stop' then
   update public.pme_admissions set state='completed',finished_at=t,finish_reason='teacher_stop'
    where id=(p_payload->>'admissionId')::uuid and event_id=e.id and state='active' and deadline>t returning * into a;
   if not found then return jsonb_build_object('error','attempt_closed');end if;
   insert into public.pme_admission_audit(admission_id,actor,action) values(a.id,p_actor,'teacher_stop');
  elsif change='extend' then
   if coalesce(p_payload->>'minutes','') !~ '^[1-9][0-9]?$' then return jsonb_build_object('error','invalid_duration');end if;
   if e.ends_at is distinct from (p_payload->>'expectedEnd')::timestamptz then return jsonb_build_object('error','schedule_changed');end if;
   shift:=make_interval(mins=>(p_payload->>'minutes')::integer);
   update public.pme_exam_events set ends_at=ends_at+shift where id=e.id;
   update public.pme_admissions set deadline=deadline+shift,retry_until=retry_until+shift
    where event_id=e.id and state in ('approved','active') and coalesce(deadline,retry_until,e.ends_at)>t;
  elsif change='reschedule' then
   new_start:=(p_payload->>'startsAt')::timestamptz;
   if e.starts_at<=t or new_start is null or new_start<=t or exists(select 1 from public.pme_admissions where event_id=e.id and started_at is not null)
    then return jsonb_build_object('error','schedule_locked');end if;
   shift:=new_start-e.starts_at;
   update public.pme_exam_events set starts_at=new_start,ends_at=ends_at+shift,checkin_at=new_start-interval '15 minutes' where id=e.id;
  else return jsonb_build_object('error','invalid_action');
  end if;
  return jsonb_build_object('ok',true,'serverNow',t);
 end if;
 if p_action in ('book','checkin') then
  select * into e from public.pme_exam_events where id=p_event and assigned_seats;
  if found then
   select ev.* into e from public.pme_bookings b join public.pme_exam_events ev on ev.id=b.event_id
    where b.booking_group=e.booking_group and b.student_key=p_student_key and ev.enabled and ev.visible;
   if not found then return jsonb_build_object('error','seat_unavailable');end if;
   if p_action='book' then
    return jsonb_build_object('state','assigned','id',e.id,'title',e.title,'room',e.room,'checkinAt',e.checkin_at,'startsAt',e.starts_at,'endsAt',e.ends_at,'serverNow',clock_timestamp());
   elsif p_event<>e.id then return jsonb_build_object('error','wrong_batch');end if;
  end if;
 end if;
 r:=public.pme_admission_previous(p_action,p_event,p_student_key,p_token,p_actor,p_payload,p_email);
 if p_action in ('events','staff_events') and r ? 'events' then
  r:=jsonb_set(r,'{events}',(select coalesce(jsonb_agg(item||jsonb_build_object('assignedSeats',ev.assigned_seats) order by n),'[]')
    from jsonb_array_elements(r->'events') with ordinality as v(item,n) join public.pme_exam_events ev on ev.id=(item->>'id')::uuid));
 end if;
 return r;
end $$;
revoke all on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) to service_role;
-- The rubric follows the question set saved on the attempt, including short exams.
do $$
declare definition text:=pg_get_functiondef('public.pme_admission_scheduled(text,uuid,text,uuid,uuid,jsonb,text)'::regprocedure);
begin
 definition:=replace(definition,'jsonb_array_length(a.questions)<>8','jsonb_array_length(a.questions)=0');
 definition:=replace(definition,'for i in 0..7 loop','for i in 0..jsonb_array_length(a.questions)-1 loop');
 execute definition;
end $$;
