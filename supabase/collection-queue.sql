create table public.plankeo_collection_jobs (
 id uuid primary key default gen_random_uuid(),
 requested_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','running','done','partial','failed','cancelled')),
 started_at timestamptz,
 finished_at timestamptz,
 worker_id uuid references auth.users(id),
 candidates integer check(candidates between 0 and 500),
 errors integer check(errors between 0 and 500)
);
create unique index plankeo_one_active_collection on public.plankeo_collection_jobs ((true)) where status in ('pending','running');
alter table public.plankeo_collection_jobs enable row level security;
revoke all on public.plankeo_collection_jobs from public,anon,authenticated;
grant select on public.plankeo_collection_jobs to authenticated;
grant insert(status) on public.plankeo_collection_jobs to authenticated;
grant update(status,candidates,errors) on public.plankeo_collection_jobs to authenticated;
create policy jobs_read on public.plankeo_collection_jobs for select to authenticated using (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role in ('admin','collector')));
create policy jobs_create on public.plankeo_collection_jobs for insert to authenticated with check (requested_by=(select auth.uid()) and status='pending' and exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
create policy jobs_update on public.plankeo_collection_jobs for update to authenticated using (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role in ('admin','collector'))) with check (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role in ('admin','collector')));
create function public.plankeo_job_transition() returns trigger language plpgsql security invoker set search_path='' as $$
declare role_name text; n integer;
begin
 select role into role_name from public.plankeo_members where user_id=auth.uid();
 if tg_op='INSERT' then
  select count(*) into n from public.plankeo_sources where enabled and length(trim(permission))>0;
  if role_name is distinct from 'admin' or n not between 1 and 20 or not exists(select 1 from public.plankeo_sources where enabled) then raise exception '1-20 authorized sources required';end if;
  return new;
 end if;
 if role_name='collector' and old.status='pending' and new.status='running' then
  new.started_at=now();new.worker_id=auth.uid();new.candidates=null;new.errors=null;
 elsif role_name='collector' and old.status='running' and old.worker_id=auth.uid() and new.status in ('done','partial','failed') then
  if new.status='done' and (new.candidates is null or new.errors is distinct from 0) then raise exception 'Invalid result';end if;
  if new.status='partial' and (new.candidates is null or coalesce(new.errors,0)<1) then raise exception 'Invalid result';end if;
  new.finished_at=now();
 elsif role_name='admin' and new.status='cancelled' and (old.status='pending' or (old.status='running' and old.started_at<now()-interval '60 minutes')) then
  new.finished_at=now();new.candidates=null;new.errors=null;
 else raise exception 'Invalid collection transition';
 end if;
 return new;
end;$$;
revoke all on function public.plankeo_job_transition() from public,anon,authenticated;
create trigger plankeo_job_transition before insert or update on public.plankeo_collection_jobs for each row execute function public.plankeo_job_transition();
