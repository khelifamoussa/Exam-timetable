-- Apply to the selected Supabase project. Only the Edge Function service role can call this API.
create table public.pme_students (
 student_key text primary key, created_at timestamptz not null default now()
);
create table public.pme_attempts (
 id uuid primary key default gen_random_uuid(),
 student_key text not null references public.pme_students(student_key),
 attempt_no smallint not null check (attempt_no between 1 and 2),
 token uuid not null unique,
 status text not null check (status in ('active','cancelled','completed')),
 started_at timestamptz not null default now(),
 deadline timestamptz not null default (now()+interval '30 minutes'),
 ended_at timestamptz, reason text, result jsonb,
 unique(student_key,attempt_no)
);
create unique index pme_one_active on public.pme_attempts(student_key) where status='active';
alter table public.pme_students enable row level security;
alter table public.pme_attempts enable row level security;
revoke all on public.pme_students,public.pme_attempts from anon,authenticated;
grant select,insert,update on public.pme_students,public.pme_attempts to service_role;
create function public.pme_command(p_action text,p_student_key text,p_token uuid,p_result jsonb default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare a public.pme_attempts; n integer; t timestamptz:=clock_timestamp();
begin
 if p_action not in ('start','cancel','status','complete') or p_token is null or length(p_student_key)<>64 then
   return jsonb_build_object('error','invalid_request');
 end if;
 insert into public.pme_students(student_key) values(p_student_key) on conflict do nothing;
 perform 1 from public.pme_students where student_key=p_student_key for update;
 -- A token identifies exactly one attempt: repeated start requests never consume extra attempts.
 select * into a from public.pme_attempts where student_key=p_student_key and token=p_token;
 if found then
   if a.status='active' and p_action='cancel' then
     update public.pme_attempts set status='cancelled',ended_at=t,reason='page_left' where id=a.id returning * into a;
   elsif a.status='active' and p_action='complete' and t<=a.deadline+interval '30 seconds' then
     update public.pme_attempts set status='completed',ended_at=t,result=p_result where id=a.id returning * into a;
   elsif a.status='active' and t>a.deadline+interval '30 seconds' then
     update public.pme_attempts set status='cancelled',ended_at=t,reason='expired' where id=a.id returning * into a;
   end if;
   return jsonb_build_object('id',a.id,'n',a.attempt_no,'status',a.status,'started',extract(epoch from a.started_at)*1000,'deadline',extract(epoch from a.deadline)*1000,'result',a.result,'serverNow',extract(epoch from t)*1000);
 end if;
 if p_action<>'start' then return jsonb_build_object('error','invalid_session'); end if;
 if exists(select 1 from public.pme_attempts where student_key=p_student_key and status='completed') then
   return jsonb_build_object('error','already_completed');
 end if;
 -- No lease takeover while a phone is offline: the original attempt owns the full exam window.
 update public.pme_attempts set status='cancelled',ended_at=t,reason='expired'
 where student_key=p_student_key and status='active' and deadline+interval '30 seconds'<t;
 if exists(select 1 from public.pme_attempts where student_key=p_student_key and status='active') then
   return jsonb_build_object('error','account_in_use');
 end if;
 select count(*) into n from public.pme_attempts where student_key=p_student_key;
 if n>=2 then return jsonb_build_object('error','attempts_exhausted'); end if;
 insert into public.pme_attempts(student_key,attempt_no,token,status) values(p_student_key,n+1,p_token,'active') returning * into a;
 return jsonb_build_object('id',a.id,'n',a.attempt_no,'status',a.status,'started',extract(epoch from a.started_at)*1000,'deadline',extract(epoch from a.deadline)*1000,'serverNow',extract(epoch from t)*1000);
end $$;
revoke all on function public.pme_command(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pme_command(text,text,uuid,jsonb) to service_role;
