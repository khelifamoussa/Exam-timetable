-- The authenticated admission RPC remains the only entry point for roster data.
alter table public.pme_bookings add column attendance_identity jsonb;
alter table public.pme_admissions add column attendance_identity jsonb;

-- Compare the actual prompts and inputs, independently of presentation order.
create function public.pme_question_signature(questions jsonb)
returns text language sql immutable strict security invoker set search_path='' as $$
 select encode(sha256(convert_to(
  coalesce(string_agg(jsonb_build_array(q->>'prompt',q->>'code')::text, '|'
      order by q->>'prompt',q->>'code'),''), 'UTF8')), 'hex')
 from jsonb_array_elements(questions) q
$$;
revoke all on function public.pme_question_signature(jsonb) from public,anon,authenticated;
grant execute on function public.pme_question_signature(jsonb) to service_role;

create or replace function public.pme_admission_scheduled(p_action text,p_event uuid,p_student_key text default null,p_token uuid default null,p_actor uuid default null,p_payload jsonb default '{}',p_email text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.pme_exam_events; a public.pme_admissions; t timestamptz:=clock_timestamp(); result jsonb; owner_access boolean:=false; teacher_access boolean:=false; staff_access boolean:=false; history jsonb; new_items jsonb; total numeric; i integer; v numeric; qmax numeric; booking public.pme_bookings; exam_group uuid; seats integer; changed integer;
 open_at timestamptz; start_at timestamptz; end_at timestamptz;
 roster_absent jsonb; identity_data jsonb; selected_questions jsonb; candidate jsonb; signature text;
begin
 owner_access:=p_actor is not null and exists(select 1 from public.pme_owners where email=lower(p_email));
 staff_access:=p_actor is not null and (owner_access or exists(select 1 from public.pme_event_staff where email=lower(p_email) and event_id=p_event));
 teacher_access:=p_actor is not null and (owner_access or exists(select 1 from public.pme_event_staff where email=lower(p_email) and event_id=p_event and role='teacher'));
 if p_action='manage_event' then
  if not owner_access then return jsonb_build_object('error','forbidden');end if;
  begin
   open_at:=(p_payload->>'checkinAt')::timestamptz;
   start_at:=(p_payload->>'startsAt')::timestamptz;
   end_at:=(p_payload->>'endsAt')::timestamptz;
  exception when invalid_datetime_format or datetime_field_overflow then
   return jsonb_build_object('error','invalid_schedule');
  end;
  if start_at is null or open_at is null or end_at is null or start_at<=t
     or open_at>start_at or end_at<=start_at or end_at>start_at+interval '2 hours'
     or coalesce(length(trim(p_payload->>'title')),0) not between 1 and 200
     or coalesce(length(trim(p_payload->>'room')),0) not between 1 and 200 then
    return jsonb_build_object('error','invalid_schedule');
  end if;
  insert into public.pme_exam_events(title,room,checkin_at,starts_at,ends_at,enabled,visible,booking_group,overflow_allowed)
  values(trim(p_payload->>'title'),trim(p_payload->>'room'),open_at,start_at,end_at,true,true,
     gen_random_uuid(),coalesce(p_payload->>'overflow','false')='true') returning * into e;
  return jsonb_build_object('id',e.id);
 end if;
 if p_action in ('events','staff_events') then
  if p_action='staff_events' and p_actor is null then return jsonb_build_object('error','forbidden');end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',ev.id,'title',ev.title,'room',ev.room,'demo',ev.demo,'startsAt',ev.starts_at,'endsAt',ev.ends_at,
    'checkinAt',coalesce(ev.checkin_at,ev.starts_at-interval '15 minutes'),'timezone',ev.timezone,
    'managed',ev.booking_group is not null,'capacity',ev.capacity,'confirmed',counts.confirmed,'waiting',counts.waiting,
    'overflow',ev.overflow_allowed,'visible',ev.visible
  ) order by case when p_action='events' then ev.starts_at end,
             case when p_action='staff_events' then ev.starts_at end desc),'[]') into result
  from public.pme_exam_events ev
  left join lateral (
    select count(*) filter(where state='confirmed') as confirmed,count(*) filter(where state='waitlist') as waiting
    from public.pme_bookings where event_id=ev.id
  ) counts on true
  where (p_action='events' and ev.enabled and ev.visible) or
   (p_action='staff_events' and (owner_access or exists(
     select 1 from public.pme_event_staff st where st.event_id=ev.id and st.email=lower(p_email))));
  return jsonb_build_object('events',result,'isOwner',owner_access,'serverNow',t);
 end if;

 if p_action in ('book','checkin') and jsonb_typeof(p_payload->'identity')='object' then
  identity_data:=jsonb_build_object('name',left(p_payload->>'name',200),'registration',left(p_payload->>'registration',64),
   'firstName',left(p_payload->'identity'->>'firstName',95),'lastName',left(p_payload->'identity'->>'lastName',95),
   'specialty',left(p_payload->'identity'->>'specialty',100));
 end if;
 if p_action in ('book','allow_overflow','set_room','set_visibility') then
  if p_action='book' then
   if p_student_key is null or length(p_student_key)<>64 then return jsonb_build_object('error','invalid_identity');end if;
   select booking_group into exam_group from public.pme_exam_events where id=p_event;
   if exam_group is null then return jsonb_build_object('error','event_unavailable');end if;
   perform pg_advisory_xact_lock(hashtextextended(exam_group::text||p_student_key,0));
  elsif not teacher_access then
   return jsonb_build_object('error','forbidden');
  end if;
  select * into e from public.pme_exam_events where id=p_event and enabled for update;
  if not found or e.booking_group is null then return jsonb_build_object('error','event_unavailable');end if;
  t:=clock_timestamp();
  if p_action='set_room' then
   if t>=e.starts_at or coalesce(length(trim(p_payload->>'room')),0) not between 1 and 200 then
    return jsonb_build_object('error','room_change_closed');
   end if;
   update public.pme_exam_events set room=trim(p_payload->>'room') where id=p_event;
   return jsonb_build_object('ok',true,'serverNow',t);
  elsif p_action='set_visibility' then
   if t>=e.starts_at and t<e.ends_at then return jsonb_build_object('error','schedule_locked');end if;
   update public.pme_exam_events set visible=(p_payload->>'visible'='true') where id=p_event;
   return jsonb_build_object('ok',true,'serverNow',t);
  elsif p_action='allow_overflow' then
   if not e.overflow_allowed or t>=e.ends_at then return jsonb_build_object('error','overflow_closed');end if;
   update public.pme_bookings set state='confirmed' where event_id=p_event and state='waitlist';
   get diagnostics changed=row_count;
   return jsonb_build_object('ok',true,'count',changed,'serverNow',t);
  end if;

  select * into booking from public.pme_bookings where booking_group=e.booking_group and student_key=p_student_key;
  if found then
   if booking.event_id<>p_event then
    return jsonb_build_object('error','already_booked');
   end if;
  else
   if not e.visible or t>=e.starts_at then return jsonb_build_object('error','booking_closed');end if;
   select count(*) into seats from public.pme_bookings where event_id=p_event and state='confirmed';
   if seats>=e.capacity and not e.overflow_allowed then return jsonb_build_object('error','event_full');end if;
   insert into public.pme_bookings(booking_group,student_key,event_id,state)
   values(e.booking_group,p_student_key,p_event,case when seats<e.capacity then 'confirmed' else 'waitlist' end)
   returning * into booking;
  end if;
  if identity_data is not null then
   update public.pme_bookings set attendance_identity=identity_data
    where booking_group=e.booking_group and student_key=p_student_key and attendance_identity is distinct from identity_data;
  end if;
  return jsonb_build_object('state',booking.state,'id',e.id,'room',e.room,'checkinAt',e.checkin_at,
   'startsAt',e.starts_at,'endsAt',e.ends_at,'serverNow',t);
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
  -- Serialize variant selection within the session before acquiring an admission row lock.
  if p_action='begin' then perform pg_advisory_xact_lock(hashtextextended('pme-variants:'||p_event::text,0));end if;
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
   select coalesce(jsonb_agg(coalesce(ad.attendance_identity,b.attendance_identity,'{}')||jsonb_build_object(
    'id',ad.id,'name',ad.display_name,'registration',ad.registration,'attempt',ad.attempt_no,
    'attemptsUsed',(ad.started_at is not null)::int+(
      select count(*) from public.pme_admission_audit h where h.admission_id=ad.id and h.action='final_retry_authorized'
       and h.snapshot->>'started_at' is not null),
    'present',ad.approved_at is not null,'state',ad.state,'requestedAt',ad.requested_at,'approvedAt',ad.approved_at,
    'finishedAt',ad.finished_at,'finishReason',ad.finish_reason,'deadline',ad.deadline,
    'retryAvailable',ad.attempt_no=1 and ad.state in ('left','completed','expired')
      and t<least(coalesce(ad.deadline,e.ends_at),e.ends_at),'score',ad.grade->'score',
    'reviewed',ad.grade->'reviewed','releaseAt',ad.release_at,'reviewAllowed',ad.review_allowed,
    'reviewRequested',ad.review_requested,'mayLeave',ad.state='completed' or t>=coalesce(ad.deadline,ad.retry_until,e.ends_at)
   ) order by ad.requested_at),'[]') into result
   from public.pme_admissions ad
   left join public.pme_bookings b on b.event_id=ad.event_id and b.student_key=ad.student_key
   where ad.event_id=p_event;
   select coalesce(jsonb_agg(coalesce(b.attendance_identity,'{}')||jsonb_build_object(
    'present',false,'state','unconfirmed','attemptsUsed',0
   ) order by b.attendance_identity->>'name'),'[]') into roster_absent
   from public.pme_bookings b where b.event_id=p_event and b.state='confirmed'
    and not exists(select 1 from public.pme_admissions ad where ad.event_id=p_event and ad.student_key=b.student_key);
   return jsonb_build_object('students',result,'attendance',result||roster_absent,
    'serverNow',t,'endsAt',e.ends_at,'isOwner',owner_access,'canGrade',teacher_access,
    'canRetry',case when e.booking_group is null then staff_access else teacher_access end,
    'bookings',case when e.booking_group is null then null else (
      select jsonb_build_object('confirmed',count(*) filter(where state='confirmed'),
        'waiting',count(*) filter(where state='waitlist'),'capacity',e.capacity,'overflow',e.overflow_allowed)
      from public.pme_bookings where event_id=p_event
    ) end);
  end if;
  if p_action='retry' then
   if not (case when e.booking_group is null then staff_access else teacher_access end) then return jsonb_build_object('error','forbidden');end if;
   select * into a from public.pme_admissions where event_id=p_event and id=(p_payload->>'admissionId')::uuid for update;
   if not found then return jsonb_build_object('error','admission_not_found');end if;
   if a.attempt_no>=2 then return jsonb_build_object('error','final_attempt_used');end if;
   if a.state not in ('left','completed','expired') then return jsonb_build_object('error','attempt_not_closed');end if;
   if t>=least(coalesce(a.deadline,e.ends_at),e.ends_at) then return jsonb_build_object('error','retry_time_elapsed');end if;
   insert into public.pme_admission_audit(admission_id,actor,action,snapshot)values(a.id,p_actor,'final_retry_authorized',to_jsonb(a)-'token');
   update public.pme_admissions set attempt_no=2,token=null,state='approved',approved_at=t,approved_by=p_actor,
    started_at=null,deadline=null,finished_at=null,finish_reason=null,answers='{}',answer_version=0,questions='[]',grade=null,release_at=null,review_allowed=false,review_requested=false,retry_until=least(coalesce(deadline,e.ends_at),e.ends_at)
    where id=a.id returning * into a;
   return jsonb_build_object('id',a.id,'state',a.state,'attempt',2,'serverNow',t);
  end if;
  if t<coalesce(e.checkin_at,e.starts_at-interval '15 minutes') or t>=e.ends_at then return jsonb_build_object('error','outside_admission_window');end if;
  if coalesce((p_payload->>'presentConfirmed')::boolean,false) is not true then return jsonb_build_object('error','presence_confirmation_required');end if;
  select * into a from public.pme_admissions where event_id=p_event and id=(p_payload->>'admissionId')::uuid for update;
  if not found then return jsonb_build_object('error','admission_not_found');end if;
  if a.state<>'pending' then return jsonb_build_object('error','not_pending');end if;
  update public.pme_admissions set state='approved',approved_at=t,approved_by=p_actor where id=a.id returning * into a;
  insert into public.pme_admission_audit(admission_id,actor,action)values(a.id,p_actor,'presence_approved');
 else
  if p_student_key is null or length(p_student_key)<>64 or p_token is null then return jsonb_build_object('error','invalid_identity');end if;
  if p_action='checkin' then
   if e.booking_group is null and not exists (
     select 1 from public.pme_admissions where event_id=p_event and student_key=p_student_key
   ) then return jsonb_build_object('error','event_unavailable');end if;
   if e.booking_group is not null and not exists (
     select 1 from public.pme_bookings where event_id=p_event and student_key=p_student_key and state='confirmed'
   ) then return jsonb_build_object('error','booking_required');end if;
   if t<coalesce(e.checkin_at,e.starts_at-interval '15 minutes') then return jsonb_build_object('error','checkin_not_open');end if;
   if t>=e.ends_at and not exists(select 1 from public.pme_admissions where event_id=p_event and student_key=p_student_key and retry_until>t) then return jsonb_build_object('error','exam_ended');end if;
   insert into public.pme_admissions(event_id,student_key,display_name,registration,token)
    values(p_event,p_student_key,left(p_payload->>'name',200),left(p_payload->>'registration',64),p_token)
    on conflict(event_id,student_key) do nothing;
  end if;
  -- Serialize variant selection within the session before acquiring an admission row lock.
  if p_action='begin' then perform pg_advisory_xact_lock(hashtextextended('pme-variants:'||p_event::text,0));end if;
  select * into a from public.pme_admissions where event_id=p_event and student_key=p_student_key for update;
  if not found then return jsonb_build_object('error','admission_not_found');end if;
  if a.token is null and a.attempt_no=2 and a.retry_until>t and p_action='checkin' then
   update public.pme_admissions set token=p_token where id=a.id returning * into a;
  end if;
  if a.token is distinct from p_token then return jsonb_build_object('error','account_in_use');end if;
  if p_action='checkin' and identity_data is not null and a.attendance_identity is distinct from identity_data then
   update public.pme_admissions set attendance_identity=identity_data where id=a.id returning * into a;
  end if;
  t:=clock_timestamp();
  if t>=coalesce(a.deadline,a.retry_until,e.ends_at) and a.state in ('pending','approved','active') then
   update public.pme_admissions set state='expired',finished_at=coalesce(deadline,retry_until,e.ends_at),finish_reason='deadline' where id=a.id returning * into a;
  end if;
  if p_action='begin' then
   if a.state='approved' and t>=e.starts_at and t<coalesce(a.retry_until,e.ends_at) then
    for candidate in select value from jsonb_array_elements(
      jsonb_build_array(p_payload->'variants'->(a.attempt_no-1))||
      coalesce(p_payload->'alternativeVariants'->(a.attempt_no-1),'[]'::jsonb))
    loop
     if jsonb_typeof(candidate) is distinct from 'array' then continue;end if;
     if jsonb_array_length(candidate)=0 then continue;end if;
     signature:=public.pme_question_signature(candidate);
     if not exists(
      select 1 from public.pme_admissions ad where ad.event_id=p_event and public.pme_question_signature(ad.questions)=signature
      union all
      select 1 from public.pme_admission_audit h join public.pme_admissions ad on ad.id=h.admission_id
       where ad.event_id=p_event and h.action='final_retry_authorized'
        and public.pme_question_signature(h.snapshot->'questions')=signature
     ) then
      selected_questions:=candidate;
      exit;
     end if;
    end loop;
    if selected_questions is null then return jsonb_build_object('error','variant_unavailable');end if;
    update public.pme_admissions set state='active',started_at=t,deadline=case
      when attempt_no=2 then least(t+interval '30 minutes',retry_until,e.ends_at)
      when e.booking_group is null then t+interval '30 minutes'
      else least(t+interval '30 minutes',e.ends_at) end,questions=selected_questions
    where id=a.id returning * into a;
    insert into public.pme_admission_audit(admission_id,action)values(a.id,'exam_started');
   elsif a.state<>'active' then return jsonb_build_object('error',case when a.state='approved' then 'not_started' else 'not_approved' end);end if;
  elsif p_action='leave' then
   if a.state='active' or (e.booking_group is null and a.state in ('pending','approved')) then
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
revoke all on function public.pme_admission_scheduled(text,uuid,text,uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.pme_admission_scheduled(text,uuid,text,uuid,uuid,jsonb,text) to service_role;
