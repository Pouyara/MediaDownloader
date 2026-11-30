-- Manager dashboard: access levels, invites, plans, support tickets. Safe to run again.
alter table public.profiles add column if not exists access_tier text;     -- tier given with free access: 'standard' or 'pro'
alter table public.app_config add column if not exists plans jsonb not null default
  '{"standard":{"name":"Smart","monthly":9.99,"yearly":79},"pro":{"name":"AI Pro","monthly":19.99,"yearly":159}}'::jsonb;

-- Free access now carries a level.
create or replace function public.my_access() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'has_access', public.profile_has_access(p),
    'is_admin', p.is_admin,
    'status', p.status,
    'free_access', p.free_access,
    'sub_status', p.sub_status,
    'sub_plan', p.sub_plan,
    'tier', case when p.is_admin then 'pro'
                 when p.free_access then coalesce(p.access_tier,'pro')
                 when coalesce(p.sub_status,'') in ('active','trialing') then coalesce(p.sub_tier,'standard')
                 when p.trial_ends_at > now() then coalesce(p.trial_tier,'pro')
                 else coalesce(p.sub_tier,'standard') end,
    'sub_period_end', p.sub_period_end,
    'sub_cancel_at_period_end', p.sub_cancel_at_period_end,
    'trial_ends_at', p.trial_ends_at,
    'trial_days', c.trial_days,
    'plans', c.plans,
    'require_approval_for_paid', c.require_approval_for_paid,
    'display_name', p.display_name)
  from public.profiles p, public.app_config c where p.id = auth.uid() and c.id = 1;
$$;

-- Anyone may read the plan names and prices (shown before sign-up).
create or replace function public.public_plans() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('plans', plans, 'trial_days', trial_days) from public.app_config where id = 1;
$$;

-- One call to set what a member can use.
--   mode: 'none' (remove free access and trial), 'trial' (days), 'free' (tier, no end date)
create or replace function public.admin_set_access(target uuid, mode text, tier text default 'pro', days int default 0) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  if target = auth.uid() then raise exception 'You cannot change your own access'; end if;
  if tier not in ('standard','pro') then raise exception 'Unknown level'; end if;
  if mode = 'free' then
    update public.profiles set free_access = true, access_tier = tier, status = 'approved', decided_at = now() where id = target;
  elsif mode = 'trial' then
    if days < 1 or days > 365 then raise exception 'Pick between 1 and 365 days'; end if;
    update public.profiles set free_access = false, trial_ends_at = now() + make_interval(days => days), trial_tier = tier, decided_at = now() where id = target;
  elsif mode = 'none' then
    update public.profiles set free_access = false, trial_ends_at = least(coalesce(trial_ends_at, now()), now()), decided_at = now() where id = target;
  else raise exception 'Unknown access choice'; end if;
end $$;

create or replace function public.admin_set_manager(target uuid, allow boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  if target = auth.uid() then raise exception 'You cannot change your own manager role'; end if;
  update public.profiles set is_admin = allow, status = case when allow then 'approved' else status end where id = target;
end $$;

create or replace function public.admin_set_plans(new_plans jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  if new_plans->'standard'->>'name' is null or new_plans->'pro'->>'name' is null then raise exception 'Both plans need a name'; end if;
  update public.app_config set plans = new_plans where id = 1;
end $$;

-- Invites: the manager pre-approves an email. When that person signs up, the access is applied.
create table if not exists public.invites (
  id         uuid primary key default gen_random_uuid(),
  email      text not null,
  kind       text not null check (kind in ('free','trial')),
  tier       text not null default 'pro' check (tier in ('standard','pro')),
  days       int not null default 0,
  note       text,
  created_at timestamptz not null default now(),
  used_at    timestamptz,
  used_by    uuid references auth.users(id) on delete set null
);
create unique index if not exists invites_open_email on public.invites (lower(email)) where used_at is null;
alter table public.invites enable row level security;
grant select on public.invites to authenticated;
revoke all on public.invites from anon;
drop policy if exists "admin reads invites" on public.invites;
create policy "admin reads invites" on public.invites for select using (public.is_admin());

create or replace function public.apply_invite(uid uuid, mail text) returns void
language plpgsql security definer set search_path = public as $$
declare i public.invites;
begin
  select * into i from public.invites where lower(email) = lower(mail) and used_at is null order by created_at desc limit 1;
  if i.id is null then return; end if;
  if i.kind = 'free' then
    update public.profiles set free_access = true, access_tier = i.tier, status = 'approved', decided_at = now() where id = uid;
  else
    update public.profiles set trial_ends_at = now() + make_interval(days => greatest(i.days,1)), trial_tier = i.tier where id = uid;
  end if;
  update public.invites set used_at = now(), used_by = uid where id = i.id;
end $$;
revoke all on function public.apply_invite(uuid,text) from public, anon, authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, display_name, source)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), left(new.raw_user_meta_data->>'source', 40))
  on conflict (id) do nothing;
  perform public.apply_invite(new.id, new.email);
  return new;
end $$;

create or replace function public.admin_invite(mail text, kind text, tier text default 'pro', days int default 0, note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare existing uuid;
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  mail := lower(trim(mail));
  if mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'That email doesn''t look right'; end if;
  if kind not in ('free','trial') or tier not in ('standard','pro') then raise exception 'Unknown invite type'; end if;
  if kind = 'trial' and (days < 1 or days > 365) then raise exception 'Pick between 1 and 365 days'; end if;
  delete from public.invites where lower(email) = mail and used_at is null;
  insert into public.invites(email, kind, tier, days, note) values (mail, kind, tier, days, left(note,200));
  select id into existing from public.profiles where lower(email) = mail limit 1;
  if existing is not null then perform public.apply_invite(existing, mail); end if;   -- already a member: apply now
end $$;

create or replace function public.admin_cancel_invite(invite uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  delete from public.invites where id = invite and used_at is null;
end $$;

-- Support tickets.
create table if not exists public.tickets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  email      text,
  subject    text not null,
  status     text not null default 'open' check (status in ('open','answered','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ticket_messages (
  id         bigint generated always as identity primary key,
  ticket_id  uuid not null references public.tickets(id) on delete cascade,
  from_staff boolean not null default false,
  body       text not null,
  created_at timestamptz not null default now()
);
create index if not exists tickets_user on public.tickets(user_id, updated_at desc);
create index if not exists ticket_messages_t on public.ticket_messages(ticket_id, created_at);
alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;
grant select on public.tickets, public.ticket_messages to authenticated;
revoke all on public.tickets, public.ticket_messages from anon;
drop policy if exists "own or admin tickets" on public.tickets;
create policy "own or admin tickets" on public.tickets for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "own or admin ticket messages" on public.ticket_messages;
create policy "own or admin ticket messages" on public.ticket_messages for select
  using (exists(select 1 from public.tickets t where t.id = ticket_id and (t.user_id = auth.uid() or public.is_admin())));

create or replace function public.ticket_create(subject text, body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid; n int;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if length(trim(coalesce(subject,''))) < 2 or length(trim(coalesce(body,''))) < 2 then raise exception 'Please add a subject and a message'; end if;
  select count(*) into n from public.tickets where user_id = auth.uid() and created_at > now() - interval '1 day';
  if n >= 10 then raise exception 'Too many tickets today. Please reply on an existing one.'; end if;
  insert into public.tickets(user_id, email, subject) values (auth.uid(), (select email from public.profiles where id = auth.uid()), left(trim(subject),120)) returning id into tid;
  insert into public.ticket_messages(ticket_id, from_staff, body) values (tid, false, left(trim(body),4000));
  return tid;
end $$;

create or replace function public.ticket_reply(ticket uuid, body text) returns void
language plpgsql security definer set search_path = public as $$
declare t public.tickets; staff boolean := public.is_admin();
begin
  select * into t from public.tickets where id = ticket;
  if t.id is null or (t.user_id <> auth.uid() and not staff) then raise exception 'Ticket not found'; end if;
  if length(trim(coalesce(body,''))) < 1 then raise exception 'Write a message first'; end if;
  insert into public.ticket_messages(ticket_id, from_staff, body) values (ticket, staff and t.user_id <> auth.uid(), left(trim(body),4000));
  update public.tickets set status = case when staff and t.user_id <> auth.uid() then 'answered' else 'open' end, updated_at = now() where id = ticket;
end $$;

create or replace function public.ticket_set_status(ticket uuid, new_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if new_status not in ('open','closed') then raise exception 'Unknown status'; end if;
  update public.tickets set status = new_status, updated_at = now()
   where id = ticket and (user_id = auth.uid() or public.is_admin());
end $$;

revoke all on function public.admin_set_access(uuid,text,text,int) from public, anon;
revoke all on function public.admin_set_manager(uuid,boolean) from public, anon;
revoke all on function public.admin_set_plans(jsonb) from public, anon;
revoke all on function public.admin_invite(text,text,text,int,text) from public, anon;
revoke all on function public.admin_cancel_invite(uuid) from public, anon;
revoke all on function public.ticket_create(text,text) from public, anon;
revoke all on function public.ticket_reply(uuid,text) from public, anon;
revoke all on function public.ticket_set_status(uuid,text) from public, anon;
grant execute on function public.admin_set_access(uuid,text,text,int) to authenticated;
grant execute on function public.admin_set_manager(uuid,boolean) to authenticated;
grant execute on function public.admin_set_plans(jsonb) to authenticated;
grant execute on function public.admin_invite(text,text,text,int,text) to authenticated;
grant execute on function public.admin_cancel_invite(uuid) to authenticated;
grant execute on function public.ticket_create(text,text) to authenticated;
grant execute on function public.ticket_reply(uuid,text) to authenticated;
grant execute on function public.ticket_set_status(uuid,text) to authenticated;
grant execute on function public.public_plans() to anon, authenticated;
