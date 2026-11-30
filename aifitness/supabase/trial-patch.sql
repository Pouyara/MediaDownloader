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

