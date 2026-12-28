-- CalcRevolutions 0.4.4: display name (first + last name) on profiles.
-- Paste this whole file into the Supabase SQL Editor and run it once.
-- It is idempotent: running it again does not destroy data.
--
-- Security design:
--   * Each signed-in user may update their OWN profile row (new RLS
--     policy below), so they can set their display_name.
--   * A trigger guards the sensitive columns: role, email, id and
--     created_at may only change when the caller is an admin (or the
--     SQL Editor / service role, where auth.uid() is null). A normal
--     user therefore cannot promote themselves to admin by updating
--     their own row directly through the API.
--   * The app writes the name through set_display_name(), which only
--     ever touches the caller's own display_name.

alter table public.profiles
  add column if not exists display_name text;

-- ---------------------------------------------------------- guard trigger

create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- SQL Editor and service-role calls have no auth.uid(); they are
  -- already fully trusted (that is how the first admin is promoted).
  if auth.uid() is null then
    return new;
  end if;
  if public.current_role() = 'admin' then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.email is distinct from old.email
     or new.id is distinct from old.id
     or new.created_at is distinct from old.created_at then
    raise exception 'profiles: only an admin may change role/email/id/created_at';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_columns on public.profiles;
create trigger profiles_guard_columns
  before update on public.profiles
  for each row execute function public.guard_profile_columns();

-- --------------------------------------------------------------- RLS

-- Own-row update (for display_name). The trigger above ensures this
-- cannot be used to change role or other sensitive columns. The
-- existing profiles_admin_update policy still lets admins manage all.
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ------------------------------------------------- set_display_name RPC

-- The only write path the app uses for the name. Empty/whitespace
-- clears it (null = show email only). Length is capped server-side.
create or replace function public.set_display_name(p_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if auth.uid() is null then
    raise exception 'set_display_name: not signed in';
  end if;
  if v_name is not null then
    v_name := left(regexp_replace(v_name, '\s+', ' ', 'g'), 100);
  end if;
  update public.profiles
     set display_name = v_name
   where id = auth.uid();
  if not found then
    raise exception 'set_display_name: no profile for current user';
  end if;
  return v_name;
end;
$$;

revoke all on function public.set_display_name(text) from public, anon;
grant execute on function public.set_display_name(text) to authenticated;
