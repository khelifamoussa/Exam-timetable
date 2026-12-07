-- Preserve existing sessions and use visibility independently of admission status.
alter table public.pme_exam_events
  add column visibility text not null default 'published'
    check (visibility in ('published', 'hidden', 'archived', 'draft')),
  add column checkin_override timestamptz,
  add column creation_key uuid,
  add column created_by uuid,
  add constraint pme_event_idempotency unique (created_by, creation_key);

grant delete on public.pme_exam_events, public.pme_event_staff, public.pme_invigilators to service_role;

alter function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text)
  rename to pme_admission_core;

create function public.pme_admission_command(
  p_action text, p_event uuid, p_student_key text default null, p_token uuid default null,
  p_actor uuid default null, p_payload jsonb default '{}', p_email text default null
) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  event public.pme_exam_events;
  stamp timestamptz:=clock_timestamp();
  owns boolean:=false;
  cfg jsonb;
  start_time timestamptz;
  request_key uuid;
  command text;
  target_visibility text;
  session_title text;
  session_room text;
  recordset jsonb;
begin
  owns:=p_actor is not null and exists (
    select 1 from public.pme_owners where email=lower(p_email)
  );

  if p_action='manage_event' then
    if not owns then return jsonb_build_object('error','forbidden'); end if;
    cfg:=p_payload->'assessment';
    command:=coalesce(p_payload->>'mode','scheduled');
    request_key:=(p_payload->>'requestId')::uuid;
    if request_key is not null then
      select * into event from public.pme_exam_events where created_by=p_actor and creation_key=request_key;
      if found then return jsonb_build_object('id',event.id,'serverNow',stamp); end if;
    end if;
    if command not in ('scheduled','now','draft','demo') then
      return jsonb_build_object('error','invalid_mode');
    end if;
    if cfg is not null and not public.pme_valid_assessment(cfg) then
      return jsonb_build_object('error','invalid_assessment');
    end if;
    session_title:=trim(p_payload->>'title');
    session_room:=trim(p_payload->>'room');
    if coalesce(length(session_title),0) not between 1 and 200
       or coalesce(length(session_room),0) not between 1 and 200 then
      return jsonb_build_object('error','invalid_event');
    end if;
    start_time:=case when command in ('now','demo') then stamp else (p_payload->>'startsAt')::timestamptz end;
    if start_time is null or (command in ('scheduled','draft') and start_time<=stamp) then
      return jsonb_build_object('error','schedule_in_past');
    end if;
    insert into public.pme_exam_events
      (title,room,starts_at,ends_at,enabled,demo,assessment,visibility,checkin_override,created_by,creation_key)
      values(session_title,session_room,start_time,
        start_time+make_interval(mins=>coalesce((cfg->>'duration')::integer,30)),true,
        command='demo' or coalesce((p_payload->>'demo')::boolean,false),cfg,
        case when command='draft' then 'draft' else 'published' end,
        case when command in ('now','demo') then stamp end,p_actor,request_key)
      on conflict (created_by,creation_key) do nothing returning * into event;
    if not found then
      select * into strict event from public.pme_exam_events where created_by=p_actor and creation_key=request_key;
      return jsonb_build_object('id',event.id,'serverNow',stamp);
    end if;
    insert into public.pme_event_staff(event_id,email,role)
      select event.id,lower(trim(p_payload->>'supervisorEmail')),'invigilator'
      where coalesce(trim(p_payload->>'supervisorEmail'),'')<>'';
    insert into public.pme_event_staff(event_id,email,role)
      select event.id,lower(trim(p_payload->>'teacherEmail')),'teacher'
      where coalesce(trim(p_payload->>'teacherEmail'),'')<>''
      on conflict(event_id,email) do update set role='teacher';
    return jsonb_build_object('id',event.id,'serverNow',stamp);
  end if;

  if p_action in ('events','staff_events') then
    if p_action='staff_events' and p_actor is null then
      return jsonb_build_object('error','forbidden');
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',e.id,'title',e.title,'room',e.room,'demo',e.demo,'startsAt',e.starts_at,
      'endsAt',e.ends_at,'timezone',e.timezone,
      'checkinAt',coalesce(e.checkin_override,e.starts_at-make_interval(mins=>coalesce((e.assessment->>'checkin')::integer,15))),
      'duration',coalesce((e.assessment->>'duration')::integer,30)
    ) || case when p_action='staff_events' then jsonb_build_object(
      'assessment',e.assessment,'staffTopic',e.staff_topic,'visibility',e.visibility,
      'enabled',e.enabled,'attemptCount',counts.attempts
    ) else '{}'::jsonb end
    order by case when p_action='events' then e.starts_at end,
             case when p_action='staff_events' then e.starts_at end desc, e.id),'[]'::jsonb)
    into recordset
    from public.pme_exam_events e
    left join lateral (
      select coalesce(sum(a.attempt_no),0) as attempts
      from public.pme_admissions a where a.event_id=e.id and p_action='staff_events'
    ) counts on p_action='staff_events'
    where (p_action='events' and e.enabled and e.visibility='published' and
      case when p_payload->>'demoId' is null then not e.demo else e.demo and e.id::text=p_payload->>'demoId' end) or
      (p_action='staff_events' and (owns or (e.enabled and exists (
        select 1 from public.pme_event_staff s where s.event_id=e.id and s.email=lower(p_email)
      ))));
    return jsonb_build_object('events',recordset,'isOwner',owns,'serverNow',stamp);
  end if;

  if p_action='event_lifecycle' then
    if not owns then return jsonb_build_object('error','forbidden'); end if;
    select * into event from public.pme_exam_events where id=p_event for update;
    if not found then return jsonb_build_object('error','event_unavailable'); end if;
    command:=p_payload->>'command';
    if command='delete' then
      if not (event.demo or event.visibility='draft') or exists (
        select 1 from public.pme_admissions where event_id=p_event
      ) then return jsonb_build_object('error','event_has_history'); end if;
      if p_payload->>'confirmedTitle' is distinct from event.title then
        return jsonb_build_object('error','confirmation_mismatch');
      end if;
      delete from public.pme_event_staff where event_id=p_event;
      delete from public.pme_invigilators where event_id=p_event;
      delete from public.pme_exam_events where id=p_event;
    elsif command='rename' then
      session_title:=trim(p_payload->>'title');
      if coalesce(length(session_title),0) not between 1 and 200 then
        return jsonb_build_object('error','invalid_event');
      end if;
      update public.pme_exam_events set title=session_title where id=p_event;
    elsif command in ('hide','archive','restore','publish') then
      if (event.visibility='draft' and command in ('hide','archive')) or
         (command='restore' and event.visibility<>'archived') or
         (command='hide' and event.visibility='archived') or
         (command='publish' and (not event.enabled or event.visibility='archived' or event.ends_at<=stamp or
          (event.visibility='draft' and event.starts_at<=stamp))) then
        return jsonb_build_object('error','invalid_transition');
      end if;
      target_visibility:=case command when 'hide' then 'hidden' when 'archive' then 'archived'
        when 'restore' then 'hidden' when 'publish' then 'published' end;
      update public.pme_exam_events set visibility=target_visibility where id=p_event;
    else
      return jsonb_build_object('error','invalid_action');
    end if;
    return jsonb_build_object('ok',true,'id',p_event,'serverNow',stamp);
  end if;

  -- Serialize enrollment with event editing and removal. Reserved attempts remain usable.
  if p_action='edit_event' then
    perform 1 from public.pme_exam_events where id=p_event for update;
  elsif p_action='checkin' then
    select * into event from public.pme_exam_events where id=p_event for share;
    if found then
      if event.demo is distinct from (coalesce(p_payload->'cohort'->>'specialty','')='DEMO') then
        return jsonb_build_object('error','invalid_identity');
      end if;
      if event.visibility<>'published' and not exists (
        select 1 from public.pme_admissions where event_id=p_event and student_key=p_student_key
      ) then return jsonb_build_object('error','event_unavailable'); end if;
    end if;
  end if;

  recordset:=public.pme_admission_core(p_action,p_event,p_student_key,p_token,p_actor,p_payload,p_email);
  if p_action='finish' and recordset->>'state'='completed' and exists (
    select 1 from public.pme_exam_events where id=p_event and demo
  ) then
    update public.pme_admissions set release_at=finished_at
      where id=(recordset->>'id')::uuid and state='completed' and release_at>finished_at;
  end if;
  return recordset;
exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
  return jsonb_build_object('error','invalid_request');
end $$;
revoke all on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.pme_admission_command(text,uuid,text,uuid,uuid,jsonb,text) to service_role;
