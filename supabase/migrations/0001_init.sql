-- CalcRevolutions phase 2: central database schema.
-- Paste this whole file into the Supabase SQL Editor and run it once.
-- It is idempotent: running it again does not destroy data.
--
-- Model: the whole respondent document (periods, day types, entries) is
-- stored as one jsonb value, exactly as the app keeps it locally in
-- IndexedDB. The server adds a revision counter for conflict detection
-- and keeps every previous version in respondent_history.

-- ---------------------------------------------------------------- tables

-- One row per login account. Created automatically by a trigger below;
-- the first user must be promoted to admin manually (see README).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role text not null default 'interviewer'
    check (role in ('admin', 'interviewer', 'researcher')),
  created_at timestamptz not null default now()
);

-- Current version of each respondent. deleted_at is a tombstone for
-- soft delete: the row stays so other devices learn about the deletion.
create table if not exists public.respondents (
  id uuid primary key,
  pseudonym text,
  data jsonb not null,
  revision bigint not null default 1,
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Every accepted version, oldest to newest. Nothing is ever overwritten
-- without the previous version landing here first.
create table if not exists public.respondent_history (
  id bigint generated always as identity primary key,
  respondent_id uuid not null,
  revision bigint not null,
  data jsonb not null,
  changed_by uuid references auth.users (id),
  changed_at timestamptz not null default now()
);

create index if not exists respondent_history_respondent_idx
  on public.respondent_history (respondent_id, revision);

-- Single-row heartbeat table. The daily GitHub Actions health check
-- reads respondent counts and stamps last_checked_at, which also keeps
-- the free-plan project active.
create table if not exists public.app_health (
  id int primary key check (id = 1),
  last_checked_at timestamptz,
  note text
);

insert into public.app_health (id, note)
values (1, 'seeded by 0001_init.sql')
on conflict (id) do nothing;

-- ------------------------------------------------------------ role helper

-- Role of the currently authenticated user, or null when there is no
-- session / no profile. Security definer so RLS policies can read
-- profiles without recursing into profiles' own policies.
create or replace function public.current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

-- ------------------------------------------------------------- RLS setup

alter table public.profiles enable row level security;
alter table public.respondents enable row level security;
alter table public.respondent_history enable row level security;
alter table public.app_health enable row level security;

-- Policies are dropped and recreated so re-running this file is safe.

-- profiles: everyone sees their own row, admin sees and manages all.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.current_role() = 'admin');

drop policy if exists profiles_admin_insert on public.profiles;
create policy profiles_admin_insert on public.profiles
  for insert to authenticated
  with check (public.current_role() = 'admin');

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles
  for update to authenticated
  using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

drop policy if exists profiles_admin_delete on public.profiles;
create policy profiles_admin_delete on public.profiles
  for delete to authenticated
  using (public.current_role() = 'admin');

-- respondents: any signed-in team member (admin / interviewer /
-- researcher) can read all respondents; admin and interviewer can
-- insert and update (soft delete is an update of deleted_at);
-- hard delete is admin only. Normal writes go through push_respondent()
-- below, which adds revision checking; these policies are the floor.
drop policy if exists respondents_select on public.respondents;
create policy respondents_select on public.respondents
  for select to authenticated
  using (public.current_role() is not null);

drop policy if exists respondents_insert on public.respondents;
create policy respondents_insert on public.respondents
  for insert to authenticated
  with check (public.current_role() in ('admin', 'interviewer'));

drop policy if exists respondents_update on public.respondents;
create policy respondents_update on public.respondents
  for update to authenticated
  using (public.current_role() in ('admin', 'interviewer'))
  with check (public.current_role() in ('admin', 'interviewer'));

drop policy if exists respondents_delete on public.respondents;
create policy respondents_delete on public.respondents
  for delete to authenticated
  using (public.current_role() = 'admin');

-- history: read-only for the team; rows are written only by
-- push_respondent() (security definer), never directly by clients.
drop policy if exists history_select on public.respondent_history;
create policy history_select on public.respondent_history
  for select to authenticated
  using (public.current_role() is not null);

-- app_health: readable by anyone (the health check can verify the API
-- is up even before auth), writable only by the service role, which
-- bypasses RLS. No insert/update/delete policy = denied for others.
drop policy if exists app_health_select on public.app_health;
create policy app_health_select on public.app_health
  for select to anon, authenticated
  using (true);

-- ------------------------------------------------------- push with check

-- The only write path the app uses. Optimistic concurrency:
--   * no server row yet            -> insert at revision 1, status 'ok'
--   * server revision = base       -> update, revision + 1, history row,
--                                     status 'ok'
--   * server revision <> base      -> status 'conflict', returns the
--                                     current server revision and data,
--                                     writes nothing (no silent overwrite)
-- p_deleted = true stores a tombstone (soft delete) instead of data
-- changes being the point; data is still kept for history/restore.
create or replace function public.push_respondent(
  p_id uuid,
  p_pseudonym text,
  p_data jsonb,
  p_base_revision bigint,
  p_deleted boolean default false
)
returns table (status text, revision bigint, server_data jsonb)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := public.current_role();
  v_row public.respondents%rowtype;
begin
  if v_role is null or v_role not in ('admin', 'interviewer') then
    raise exception 'push_respondent: role % may not write respondents', coalesce(v_role, '(none)');
  end if;

  select * into v_row from public.respondents where id = p_id for update;

  if not found then
    insert into public.respondents (id, pseudonym, data, revision, updated_by, updated_at, deleted_at)
    values (p_id, p_pseudonym, p_data, 1, auth.uid(), now(),
            case when p_deleted then now() else null end);
    insert into public.respondent_history (respondent_id, revision, data, changed_by)
    values (p_id, 1, p_data, auth.uid());
    return query select 'ok'::text, 1::bigint, p_data;
    return;
  end if;

  if v_row.revision <> coalesce(p_base_revision, 0) then
    return query select 'conflict'::text, v_row.revision, v_row.data;
    return;
  end if;

  update public.respondents
     set pseudonym = p_pseudonym,
         data = p_data,
         revision = v_row.revision + 1,
         updated_by = auth.uid(),
         updated_at = now(),
         deleted_at = case when p_deleted then now() else null end
   where id = p_id;

  insert into public.respondent_history (respondent_id, revision, data, changed_by)
  values (p_id, v_row.revision + 1, p_data, auth.uid());

  return query select 'ok'::text, v_row.revision + 1, p_data;
end;
$$;

-- --------------------------------------------------- profile auto-create

-- Every new auth user gets a profile with the interviewer role.
-- Change the role afterwards in the profiles table (admin only via RLS,
-- or directly in the SQL Editor which bypasses RLS).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'interviewer')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- After creating the first user in Authentication > Users, promote
-- yourself to admin (replace the email):
--
--   update public.profiles set role = 'admin'
--   where email = 'you@example.com';
