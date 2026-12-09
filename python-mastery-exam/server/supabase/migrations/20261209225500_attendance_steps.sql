alter table public.pme_bookings add column arrived_at timestamptz;
alter function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) rename to pme_admission_private;
create function public.pme_admission_command(p_action text,p_event uuid,p_student_key text default null,p_token uuid default null,p_actor uuid default null,p_payload jsonb default '{}',p_email text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r jsonb; slot public.pme_exam_events; booking public.pme_bookings; t timestamptz;
begin
 if p_action='arrive' then
  select * into slot from public.pme_exam_events where id=p_event and visible and enabled and not demo for share;
  t:=clock_timestamp();
  if not found or t<slot.checkin_at or t>=slot.ends_at then return jsonb_build_object('error','outside_admission_window');end if;
  update public.pme_bookings set arrived_at=coalesce(arrived_at,t) where event_id=slot.id and student_key=p_student_key and state='confirmed' returning * into booking;
  if not found then return jsonb_build_object('error','booking_required');end if;
  return jsonb_build_object('arrivedAt',booking.arrived_at,'serverNow',t);
 elsif p_action='checkin' and exists(select 1 from public.pme_exam_events e join public.pme_bookings b on b.event_id=e.id where e.id=p_event and e.assigned_seats and b.student_key=p_student_key and b.arrived_at is null and clock_timestamp() between e.checkin_at and e.ends_at) then
  return jsonb_build_object('error','arrival_required');
 end if;
 r:=public.pme_admission_private(p_action,p_event,p_student_key,p_token,p_actor,p_payload,p_email);
 if p_action='my_events' then
  select coalesce(jsonb_agg((item-'title')||jsonb_build_object('arrivedAt',bk.arrived_at,'state',ad.state,'releaseAt',
     coalesce(ad.release_at,case when ad.state='active' then ad.deadline+interval '2 hours' end)) order by n),'[]') into r
   from jsonb_array_elements(r->'events') with ordinality as it(item,n)
   left join public.pme_bookings bk on bk.event_id=(item->>'id')::uuid and bk.student_key=p_student_key
   left join public.pme_admissions ad on ad.event_id=(item->>'id')::uuid and ad.student_key=p_student_key;
  return jsonb_build_object('events',r,'serverNow',clock_timestamp());
 end if;
 if p_action='book' then return r-'title';end if;
 return r;
end $$;
revoke all on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) to service_role;

create function public.pme_finished_release() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.finished_at is not null and old.finished_at is null and
    not exists(select 1 from public.pme_exam_events where id=new.event_id and live_demo) then
  new.release_at:=new.finished_at+interval '2 hours';
 end if;
 return new;
end $$;
revoke all on function public.pme_finished_release() from public,anon,authenticated;
create trigger zz_finished_release before update on public.pme_admissions for each row execute function public.pme_finished_release();
