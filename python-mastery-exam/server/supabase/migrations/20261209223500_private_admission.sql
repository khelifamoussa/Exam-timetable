create table public.pme_added_students (
 student_key text primary key, normalized_name text not null, specialty text not null,
 added_by uuid not null, added_at timestamptz not null default now()
);
alter table public.pme_added_students enable row level security;
revoke all on public.pme_added_students from public,anon,authenticated;
grant select,insert on public.pme_added_students to service_role;
alter table public.pme_admissions add column published_attempt integer;

alter function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) rename to pme_admission_room;
create function public.pme_admission_command(p_action text,p_event uuid,p_student_key text default null,p_token uuid default null,p_actor uuid default null,p_payload jsonb default '{}',p_email text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r jsonb; e public.pme_exam_events; a public.pme_admissions; student text; count_seats int;
 is_owner boolean:=p_actor is not null and exists(select 1 from public.pme_owners where email=lower(p_email));
begin
 if p_action='events' and not (p_payload ? 'demoId') then
  return jsonb_build_object('events','[]'::jsonb,'serverNow',clock_timestamp());
 elsif p_action='my_events' then
  select coalesce(jsonb_agg(jsonb_build_object('id',ev.id,'title',ev.title,'room',ev.room,'startsAt',ev.starts_at,
   'endsAt',ev.ends_at,'checkinAt',coalesce(ev.checkin_at,ev.starts_at-interval '15 minutes'),'assignedSeats',ev.assigned_seats,'managed',ev.booking_group is not null)
   order by (ev.ends_at>clock_timestamp()) desc,ev.starts_at desc),'[]') into r
   from public.pme_exam_events ev where ev.enabled and not ev.demo and
    ((ev.visible and exists(select 1 from public.pme_bookings b where b.event_id=ev.id and b.student_key=p_student_key))
     or exists(select 1 from public.pme_admissions ad where ad.event_id=ev.id and ad.student_key=p_student_key));
  return jsonb_build_object('events',r,'serverNow',clock_timestamp());
 elsif p_action='add_student' then
  if not is_owner then return jsonb_build_object('error','forbidden');end if;
  if p_payload->>'onRoster'='true' then return jsonb_build_object('error','already_registered');end if;
  select * into e from public.pme_exam_events where id=p_event and enabled and visible and assigned_seats and not demo and ends_at>clock_timestamp() for update;
  if not found then return jsonb_build_object('error','event_unavailable');end if;
  student:=p_payload->>'studentKey';
  if coalesce(student,'') !~ '^[0-9a-f]{64}$' or coalesce(length(p_payload->>'normalizedName'),0)=0 then return jsonb_build_object('error','invalid_identity');end if;
  perform pg_advisory_xact_lock(hashtextextended(student,0));
  if exists(select 1 from public.pme_bookings where booking_group=e.booking_group and student_key=student) then return jsonb_build_object('error','already_booked');end if;
  if exists(select 1 from public.pme_added_students where student_key=student and normalized_name<>p_payload->>'normalizedName') then return jsonb_build_object('error','identity_conflict');end if;
  insert into public.pme_added_students(student_key,normalized_name,specialty,added_by) values(student,p_payload->>'normalizedName',p_payload->'identity'->>'specialty',p_actor) on conflict do nothing;
  insert into public.pme_bookings(booking_group,event_id,student_key,state,attendance_identity) values(e.booking_group,e.id,student,'confirmed',p_payload->'identity');
  select count(*) into count_seats from public.pme_bookings where event_id=e.id and state='confirmed';
  update public.pme_exam_events set capacity=greatest(capacity,count_seats) where id=e.id;
  return jsonb_build_object('ok',true);
 elsif p_action='publish_score' then
  if not is_owner then return jsonb_build_object('error','forbidden');end if;
  update public.pme_admissions set published_attempt=attempt_no
   where event_id=p_event and id=(p_payload->>'admissionId')::uuid and state in ('completed','expired','left') and clock_timestamp()>=release_at returning * into a;
  if not found then return jsonb_build_object('error','release_not_due');end if;
  insert into public.pme_admission_audit(admission_id,actor,action) values(a.id,p_actor,'score_published');
  return jsonb_build_object('ok',true);
 end if;
 r:=public.pme_admission_room(p_action,p_event,p_student_key,p_token,p_actor,p_payload,p_email);
 if p_action in ('result','request_review') and r ? 'released' and
    not exists(select 1 from public.pme_exam_events where id=p_event and live_demo) and
    not exists(select 1 from public.pme_admissions where event_id=p_event and student_key=p_student_key and published_attempt=attempt_no and clock_timestamp()>=release_at) then
  return jsonb_build_object('state',r->'state','releaseAt',r->'releaseAt','released',false,'serverNow',r->'serverNow');
 elsif p_action='details' and r ? 'id' then
  return r||jsonb_build_object('canPublish',is_owner,'published',exists(select 1 from public.pme_admissions where id=(r->>'id')::uuid and published_attempt=attempt_no));
 end if;
 return r;
end $$;
revoke all on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) to service_role;
