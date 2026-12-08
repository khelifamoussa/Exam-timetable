-- Isolate live demonstrations from the official schedule and admission identities.
alter table public.pme_exam_events add column live_demo boolean not null default false;
alter table public.pme_exam_events add constraint pme_live_demo_private
  check (not live_demo or (demo and not visible and booking_group is not null));

alter function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text)
  rename to pme_admission_scheduled;

create function public.pme_admission_command(
 p_action text,p_event uuid,p_student_key text default null,p_token uuid default null,
 p_actor uuid default null,p_payload jsonb default '{}',p_email text default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 slot public.pme_exam_events;
 stamp timestamptz:=clock_timestamp();
 response jsonb;
begin
 if p_action='launch_demo' then
  if p_actor is null or not exists(select 1 from public.pme_owners where email=lower(p_email)) then
   return jsonb_build_object('error','forbidden');
  end if;
  insert into public.pme_exam_events(title,room,checkin_at,starts_at,ends_at,enabled,demo,visible,booking_group,live_demo)
  values('PYTHON 1 — تجريبي','تجربة عن بُعد',stamp,stamp,stamp+interval '30 minutes',true,true,false,gen_random_uuid(),true)
  returning * into slot;
  return jsonb_build_object('id',slot.id,'endsAt',slot.ends_at,'serverNow',stamp);
 end if;

 if p_action='events' and p_payload ? 'demoId' then
  select * into slot from public.pme_exam_events
   where id::text=p_payload->>'demoId' and enabled and live_demo and ends_at>stamp;
  if not found then return jsonb_build_object('events','[]'::jsonb,'serverNow',stamp);end if;
  return jsonb_build_object('events',jsonb_build_array(jsonb_build_object(
   'id',slot.id,'title',slot.title,'room',slot.room,'checkinAt',slot.checkin_at,
   'startsAt',slot.starts_at,'endsAt',slot.ends_at,'liveDemo',true,'demo',true,'managed',true
  )),'serverNow',stamp);
 end if;

 if p_action='staff_events' then
  response:=public.pme_admission_scheduled(p_action,p_event,p_student_key,p_token,p_actor,p_payload,p_email);
  if response ? 'events' then
   response:=jsonb_set(response,'{events}',(
    select coalesce(jsonb_agg(item.value||jsonb_build_object('liveDemo',ev.live_demo) order by item.ordinality),'[]'::jsonb)
    from jsonb_array_elements(response->'events') with ordinality as item(value,ordinality)
    join public.pme_exam_events ev on ev.id=(item.value->>'id')::uuid
   ));
  end if;
  return response;
 end if;

 if p_action in ('book','checkin','status','begin','result','request_review','save','finish','leave','set_visibility') then
  select * into slot from public.pme_exam_events where id=p_event;
  if slot.live_demo then
   if p_action in ('book','set_visibility') then return jsonb_build_object('error','demo_private');end if;
   if p_payload->>'demoSession' is distinct from slot.id::text then
    return jsonb_build_object('error','invalid_demo');
   end if;
   if p_action='checkin' then
    select * into slot from public.pme_exam_events where id=p_event for update;
    if p_student_key is null or length(p_student_key)<>64 or p_token is null then
     return jsonb_build_object('error','invalid_identity');
    end if;
    if not slot.enabled or stamp>=slot.ends_at then
     return jsonb_build_object('error','exam_ended');
    end if;
    if not exists(select 1 from public.pme_bookings where booking_group=slot.booking_group and student_key=p_student_key) then
     if (select count(*) from public.pme_bookings where event_id=slot.id)>=slot.capacity then
      return jsonb_build_object('error','event_full');
     end if;
     insert into public.pme_bookings(booking_group,student_key,event_id,state)
     values(slot.booking_group,p_student_key,slot.id,'confirmed');
    end if;
   end if;
  elsif p_payload ? 'demoSession' then
   return jsonb_build_object('error','invalid_demo');
  end if;
 end if;

 response:=public.pme_admission_scheduled(p_action,p_event,p_student_key,p_token,p_actor,p_payload,p_email);
 if slot.live_demo and p_action in ('finish','leave') and response->>'state'='completed' then
  update public.pme_admissions set release_at=finished_at
   where id=(response->>'id')::uuid and release_at>finished_at;
 end if;
 return response;
end $$;
revoke all on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) to service_role;
