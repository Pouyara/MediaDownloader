-- AI Fitness: database setup for Supabase.
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- It is safe to run again later (it only adds what is missing and replaces functions).

-- 1. Member profiles.
--    status:      'pending' (new), 'approved' (you approved them), 'rejected' (blocked)
--    free_access: you gave this person access without paying (friends, family, testers)
--    sub_*:       filled in automatically by the Stripe webhook
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text not null,
  display_name  text,
  status        text not null default 'pending' check (status in ('pending','approved','rejected')),
  is_admin      boolean not null default false,
  created_at    timestamptz not null default now(),
  decided_at    timestamptz
);
alter table public.profiles add column if not exists source text;               -- "how did you hear about us"
alter table public.profiles add column if not exists free_access boolean not null default false;
alter table public.profiles add column if not exists sub_tier text;   -- 'standard' or 'pro' (Pro = AI coach and other OpenAI features)
alter table public.profiles add column if not exists stripe_customer_id text unique;
alter table public.profiles add column if not exists sub_id text;
alter table public.profiles add column if not exists sub_status text;          -- Stripe status: active, trialing, past_due, canceled, unpaid, incomplete...
alter table public.profiles add column if not exists sub_plan text;            -- 'monthly' or 'yearly'
alter table public.profiles add column if not exists sub_period_end timestamptz;
alter table public.profiles add column if not exists sub_cancel_at_period_end boolean not null default false;
alter table public.profiles add column if not exists sub_updated_at timestamptz;

-- 2. Business settings (one row).
create table if not exists public.app_config (
  id int primary key default 1 check (id = 1),
  require_approval_for_paid boolean not null default false   -- true = paying customers also wait for your approval
);
insert into public.app_config(id) values (1) on conflict (id) do nothing;

-- 3. Each person's plan settings and completed workouts.
create table if not exists public.settings (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.workouts (
  id         text not null,
  user_id    uuid not null references auth.users(id) on delete cascade,
  date       timestamptz not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists workouts_user_date on public.workouts(user_id, date desc);

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, display_name, source)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)), left(new.raw_user_meta_data->>'source', 40))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- The single access rule used everywhere.
create or replace function public.profile_has_access(p public.profiles) returns boolean
language sql stable security definer set search_path = public as $$
  select p.status <> 'rejected' and (
    p.is_admin
    or p.free_access
    or ( coalesce(p.sub_status,'') in ('active','trialing')
         and coalesce(p.sub_period_end, now() + interval '1 day') > now() - interval '3 days'
         and (p.status = 'approved' or not (select require_approval_for_paid from public.app_config where id = 1)) )
  );
$$;
create or replace function public.has_access() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select public.profile_has_access(p) from public.profiles p where p.id = auth.uid()), false);
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and is_admin and status <> 'rejected');
$$;
-- Kept for compatibility with the first version.
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$ select public.has_access(); $$;

-- What the app asks after sign-in.
create or replace function public.my_access() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'has_access', public.profile_has_access(p),
    'is_admin', p.is_admin,
    'status', p.status,
    'free_access', p.free_access,
    'sub_status', p.sub_status,
    'sub_plan', p.sub_plan,
    'tier', case when p.is_admin or p.free_access then 'pro' else coalesce(p.sub_tier,'standard') end,
    'sub_period_end', p.sub_period_end,
    'sub_cancel_at_period_end', p.sub_cancel_at_period_end,
    'require_approval_for_paid', (select require_approval_for_paid from public.app_config where id = 1),
    'display_name', p.display_name)
  from public.profiles p where p.id = auth.uid();
$$;

-- Row-level security: people only ever see their own rows, and only while they have access.
alter table public.profiles   enable row level security;
alter table public.settings   enable row level security;
alter table public.workouts   enable row level security;
alter table public.app_config enable row level security;

-- Table access for signed-in users (row level security above still limits every row).
grant select on public.profiles, public.app_config to authenticated;
grant select, insert, update, delete on public.settings, public.workouts to authenticated;
revoke all on public.profiles, public.app_config, public.settings, public.workouts from anon;

drop policy if exists "read own profile or admin reads all" on public.profiles;
create policy "read own profile or admin reads all" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
-- No insert/update/delete policies on profiles: changes go through the functions below.

drop policy if exists "admin reads config" on public.app_config;
create policy "admin reads config" on public.app_config for select using (public.is_admin());

drop policy if exists "own settings" on public.settings;
create policy "own settings" on public.settings
  for all using (user_id = auth.uid() and public.has_access())
  with check (user_id = auth.uid() and public.has_access());

drop policy if exists "own workouts" on public.workouts;
create policy "own workouts" on public.workouts
  for all using (user_id = auth.uid() and public.has_access())
  with check (user_id = auth.uid() and public.has_access());
-- The admin can manage members but cannot read anyone's workouts.

-- Admin actions.
create or replace function public.admin_set_status(target uuid, new_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  if new_status not in ('pending','approved','rejected') then raise exception 'Unknown status'; end if;
  if target = auth.uid() then raise exception 'You cannot change your own status'; end if;
  update public.profiles set status = new_status, decided_at = now() where id = target;
end $$;

create or replace function public.admin_set_free_access(target uuid, allow boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  update public.profiles set free_access = allow, status = case when allow then 'approved' else status end, decided_at = now() where id = target;
end $$;

create or replace function public.admin_set_config(require_approval boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  update public.app_config set require_approval_for_paid = require_approval where id = 1;
end $$;

-- Called ONLY by the Stripe webhook (server key). Links a payment to a person and records the subscription.
drop function if exists public.apply_stripe_subscription(uuid,text,text,text,text,text,timestamptz,boolean);
create or replace function public.apply_stripe_subscription(
  p_user uuid, p_email text, p_customer text, p_sub text, p_status text, p_plan text,
  p_period_end timestamptz, p_cancel_at_period_end boolean, p_tier text default null) returns text
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  select id into target from public.profiles where stripe_customer_id = p_customer;
  if target is null and p_user is not null then select id into target from public.profiles where id = p_user; end if;
  if target is null and p_email is not null then select id into target from public.profiles where lower(email) = lower(p_email) order by created_at limit 1; end if;
  if target is null then return 'no matching member'; end if;
  update public.profiles set
    stripe_customer_id = coalesce(stripe_customer_id, p_customer),
    sub_id = p_sub, sub_status = p_status, sub_plan = coalesce(p_plan, sub_plan), sub_tier = coalesce(p_tier, sub_tier),
    sub_period_end = p_period_end, sub_cancel_at_period_end = coalesce(p_cancel_at_period_end,false),
    sub_updated_at = now()
  where id = target;
  return 'updated ' || target::text;
end $$;

-- Any signed-in person can permanently delete their own account and all their data.
-- (Cancel a paid subscription first in "Manage billing"; deleting the account does not cancel it at Stripe.)
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();   -- cascades to profiles, settings, workouts
end $$;

-- Who may call what.
revoke all on function public.admin_set_status(uuid,text) from public, anon;
revoke all on function public.admin_set_free_access(uuid,boolean) from public, anon;
revoke all on function public.admin_set_config(boolean) from public, anon;
revoke all on function public.delete_my_account() from public, anon;
revoke all on function public.my_access() from public, anon;
revoke all on function public.apply_stripe_subscription(uuid,text,text,text,text,text,timestamptz,boolean,text) from public, anon, authenticated;
revoke all on function public.profile_has_access(public.profiles) from public, anon, authenticated;
grant execute on function public.admin_set_status(uuid,text) to authenticated;
grant execute on function public.admin_set_free_access(uuid,boolean) to authenticated;
grant execute on function public.admin_set_config(boolean) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.my_access() to authenticated;
grant execute on function public.apply_stripe_subscription(uuid,text,text,text,text,text,timestamptz,boolean,text) to service_role;

-- ---------------------------------------------------------------------------
-- AFTER you sign up on the website yourself, run this ONE line (with your email)
-- to make yourself the manager. Your login will then open the dashboard.
--
--   update public.profiles set status = 'approved', is_admin = true where email = 'YOUR-EMAIL-HERE';
-- ---------------------------------------------------------------------------
-- Free trial inside the app (no card needed). Safe to run again.
alter table public.app_config add column if not exists trial_days int not null default 10 check (trial_days between 0 and 365);
alter table public.profiles add column if not exists trial_tier text;
alter table public.profiles add column if not exists trial_ends_at timestamptz;

create or replace function public.profile_has_access(p public.profiles) returns boolean
language sql stable security definer set search_path = public as $$
  select p.status <> 'rejected' and (
    p.is_admin
    or p.free_access
    or (p.trial_ends_at is not null and p.trial_ends_at > now())
    or ( coalesce(p.sub_status,'') in ('active','trialing')
         and coalesce(p.sub_period_end, now() + interval '1 day') > now() - interval '3 days'
         and (p.status = 'approved' or not (select require_approval_for_paid from public.app_config where id = 1)) )
  );
$$;

create or replace function public.my_access() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'has_access', public.profile_has_access(p),
    'is_admin', p.is_admin,
    'status', p.status,
    'free_access', p.free_access,
    'sub_status', p.sub_status,
    'sub_plan', p.sub_plan,
    'tier', case when p.is_admin or p.free_access then 'pro'
                 when coalesce(p.sub_status,'') in ('active','trialing') then coalesce(p.sub_tier,'standard')
                 when p.trial_ends_at > now() then coalesce(p.trial_tier,'pro')
                 else coalesce(p.sub_tier,'standard') end,
    'sub_period_end', p.sub_period_end,
    'sub_cancel_at_period_end', p.sub_cancel_at_period_end,
    'trial_ends_at', p.trial_ends_at,
    'trial_days', (select trial_days from public.app_config where id = 1),
    'require_approval_for_paid', (select require_approval_for_paid from public.app_config where id = 1),
    'display_name', p.display_name)
  from public.profiles p where p.id = auth.uid();
$$;

-- Trial length for the website and the app (anyone may read this one number).
create or replace function public.trial_days() returns int
language sql stable security definer set search_path = public as $$
  select trial_days from public.app_config where id = 1;
$$;

-- A member starts their one free trial. No payment needed.
create or replace function public.start_free_trial(p_tier text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare d int; ends timestamptz; p public.profiles;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select * into p from public.profiles where id = auth.uid();
  if p.id is null then raise exception 'Your account is still being set up. Try again in a moment.'; end if;
  if p.status = 'rejected' then raise exception 'This account cannot start a trial'; end if;
  if p.trial_ends_at is not null then raise exception 'Your free trial has already been used'; end if;
  select trial_days into d from public.app_config where id = 1;
  if coalesce(d,0) <= 0 then raise exception 'Free trials are switched off right now'; end if;
  ends := now() + make_interval(days => d);
  update public.profiles set trial_ends_at = ends, trial_tier = case when p_tier = 'standard' then 'standard' else 'pro' end where id = auth.uid();
  return ends;
end $$;

-- Manager: change the trial length for new trials.
create or replace function public.admin_set_trial_days(days int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  if days < 0 or days > 365 then raise exception 'Pick between 0 and 365 days'; end if;
  update public.app_config set trial_days = days where id = 1;
end $$;

-- Manager: give one member extra trial days (or end it with 0).
create or replace function public.admin_set_member_trial(target uuid, days int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  if days < 0 or days > 365 then raise exception 'Pick between 0 and 365 days'; end if;
  update public.profiles set trial_ends_at = now() + make_interval(days => days), trial_tier = coalesce(trial_tier,'pro') where id = target;
end $$;

revoke all on function public.start_free_trial(text) from public, anon;
revoke all on function public.admin_set_trial_days(int) from public, anon;
revoke all on function public.admin_set_member_trial(uuid,int) from public, anon;
grant execute on function public.start_free_trial(text) to authenticated;
grant execute on function public.admin_set_trial_days(int) to authenticated;
grant execute on function public.admin_set_member_trial(uuid,int) to authenticated;
grant execute on function public.trial_days() to anon, authenticated;

