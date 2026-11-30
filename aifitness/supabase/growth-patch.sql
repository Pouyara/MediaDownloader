-- Coupons and invite-a-friend. Safe to run again.
alter table public.profiles add column if not exists ref_code text unique;
alter table public.profiles add column if not exists referred_by uuid references public.profiles(id) on delete set null;
alter table public.profiles add column if not exists coupon_code text;
alter table public.profiles add column if not exists ref_rewarded_at timestamptz;
alter table public.app_config add column if not exists referral_days int not null default 7 check (referral_days between 0 and 365);
update public.profiles set ref_code = substr(md5(id::text || 'myaifit'),1,8) where ref_code is null;

create table if not exists public.coupons (
  code       text primary key check (code ~ '^[A-Z0-9_-]{3,24}$'),
  kind       text not null check (kind in ('percent','amount','trial_days')),
  value      numeric not null check (value > 0),
  expires_at timestamptz,
  max_uses   int,
  uses       int not null default 0,
  active     boolean not null default true,
  note       text,
  created_at timestamptz not null default now()
);
alter table public.coupons enable row level security;
grant select on public.coupons to authenticated;
revoke all on public.coupons from anon;
drop policy if exists "admin reads coupons" on public.coupons;
create policy "admin reads coupons" on public.coupons for select using (public.is_admin());

create or replace function public.admin_coupon_save(p_code text, p_kind text, p_value numeric, p_expires timestamptz, p_max int, p_active boolean, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  p_code := upper(trim(p_code));
  if p_code !~ '^[A-Z0-9_-]{3,24}$' then raise exception 'Use 3 to 24 letters or numbers for the code'; end if;
  if p_kind = 'percent' and (p_value <= 0 or p_value > 100) then raise exception 'Percent must be between 1 and 100'; end if;
  insert into public.coupons(code,kind,value,expires_at,max_uses,active,note) values (p_code,p_kind,p_value,p_expires,p_max,coalesce(p_active,true),left(p_note,200))
  on conflict (code) do update set kind=excluded.kind, value=excluded.value, expires_at=excluded.expires_at, max_uses=excluded.max_uses, active=excluded.active, note=excluded.note;
end $$;
create or replace function public.admin_coupon_delete(p_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  delete from public.coupons where code = upper(p_code);
end $$;

-- A member applies a code at the membership step.
create or replace function public.redeem_coupon(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.coupons; p public.profiles;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select * into c from public.coupons where code = upper(trim(p_code));
  if c.code is null or not c.active then raise exception 'That code isn''t valid'; end if;
  if c.expires_at is not null and c.expires_at < now() then raise exception 'That code has expired'; end if;
  if c.max_uses is not null and c.uses >= c.max_uses then raise exception 'That code has been fully used'; end if;
  select * into p from public.profiles where id = auth.uid();
  if p.coupon_code = c.code then raise exception 'You already used this code'; end if;
  if c.kind = 'trial_days' then
    update public.profiles set trial_ends_at = greatest(coalesce(trial_ends_at, now()), now()) + make_interval(days => c.value::int),
      trial_tier = coalesce(trial_tier,'pro'), coupon_code = c.code where id = auth.uid();
  else
    update public.profiles set coupon_code = c.code where id = auth.uid();   -- applied at checkout once Stripe is live
  end if;
  update public.coupons set uses = uses + 1 where code = c.code;
  return jsonb_build_object('code', c.code, 'kind', c.kind, 'value', c.value);
end $$;

-- Sign-up: profile, invite code, referral reward, manager invites.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare ref uuid;
begin
  insert into public.profiles(id, email, display_name, source, ref_code)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
          left(new.raw_user_meta_data->>'source', 40), substr(md5(new.id::text || 'myaifit'),1,8))
  on conflict (id) do nothing;
  select id into ref from public.profiles where ref_code = lower(new.raw_user_meta_data->>'ref') and id <> new.id;
  if ref is not null then
    select referral_days into d from public.app_config where id = 1;
    update public.profiles set referred_by = ref, source = coalesce(source,'friend') where id = new.id;
  end if;
  perform public.apply_invite(new.id, new.email);
  return new;
end $$;

-- Manager approves a referral: the member who invited gets the reward days.
create or replace function public.admin_reward_referral(friend uuid) returns void
language plpgsql security definer set search_path = public as $$
declare ref uuid; d int;
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  select referred_by into ref from public.profiles where id = friend and ref_rewarded_at is null;
  if ref is null then raise exception 'Nothing to reward'; end if;
  select referral_days into d from public.app_config where id = 1;
  update public.profiles set trial_ends_at = greatest(coalesce(trial_ends_at, now()), now()) + make_interval(days => greatest(d,0)), trial_tier = coalesce(trial_tier,'pro')
   where id = ref and not free_access and not is_admin and not coalesce(sub_status,'') in ('active','trialing');
  update public.profiles set ref_rewarded_at = now() where id = friend;
end $$;
revoke all on function public.admin_reward_referral(uuid) from public, anon;
grant execute on function public.admin_reward_referral(uuid) to authenticated;

create or replace function public.admin_set_referral_days(days int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  update public.app_config set referral_days = days where id = 1;
end $$;

create or replace function public.my_referrals() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', (select ref_code from public.profiles where id = auth.uid()),
    'count', (select count(*) from public.profiles where referred_by = auth.uid()),
    'rewarded', (select count(*) from public.profiles where referred_by = auth.uid() and ref_rewarded_at is not null),
    'reward_days', (select referral_days from public.app_config where id = 1));
$$;

revoke all on function public.admin_coupon_save(text,text,numeric,timestamptz,int,boolean,text) from public, anon;
revoke all on function public.admin_coupon_delete(text) from public, anon;
revoke all on function public.redeem_coupon(text) from public, anon;
revoke all on function public.admin_set_referral_days(int) from public, anon;
revoke all on function public.my_referrals() from public, anon;
grant execute on function public.admin_coupon_save(text,text,numeric,timestamptz,int,boolean,text) to authenticated;
grant execute on function public.admin_coupon_delete(text) to authenticated;
grant execute on function public.redeem_coupon(text) to authenticated;
grant execute on function public.admin_set_referral_days(int) to authenticated;
grant execute on function public.my_referrals() to authenticated;
