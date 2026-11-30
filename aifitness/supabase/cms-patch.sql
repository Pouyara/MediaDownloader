-- Control panel: content, app settings, announcements, website text, media uploads. Safe to run again.
alter table public.app_config add column if not exists coach_enabled boolean not null default true;
alter table public.app_config add column if not exists coach_daily_limit int not null default 20 check (coach_daily_limit between 0 and 500);
alter table public.app_config add column if not exists features jsonb;
alter table public.app_config add column if not exists announcement jsonb;
alter table public.app_config add column if not exists site_text jsonb;

create table if not exists public.content (
  kind       text not null check (kind in ('exercise','program','recipe','article')),
  id         text not null,
  data       jsonb not null default '{}'::jsonb,
  hidden     boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);
alter table public.content enable row level security;
grant select on public.content to anon, authenticated;
drop policy if exists "anyone reads content" on public.content;
create policy "anyone reads content" on public.content for select using (true);

create or replace function public.admin_content_save(p_kind text, p_id text, p_data jsonb, p_hidden boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  if p_id !~ '^[a-z0-9_-]{1,60}$' then raise exception 'Bad id'; end if;
  insert into public.content(kind,id,data,hidden,updated_at) values (p_kind,p_id,coalesce(p_data,'{}'::jsonb),coalesce(p_hidden,false),now())
  on conflict (kind,id) do update set data = excluded.data, hidden = excluded.hidden, updated_at = now();
end $$;
create or replace function public.admin_content_reset(p_kind text, p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  delete from public.content where kind = p_kind and id = p_id;
end $$;

create or replace function public.admin_set_settings(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  update public.app_config set
    coach_enabled     = coalesce((p->>'coach_enabled')::boolean, coach_enabled),
    coach_daily_limit = coalesce((p->>'coach_daily_limit')::int, coach_daily_limit),
    features          = case when p ? 'features' then p->'features' else features end,
    announcement      = case when p ? 'announcement' then p->'announcement' else announcement end,
    site_text         = case when p ? 'site_text' then p->'site_text' else site_text end
  where id = 1;
end $$;

-- What the website and sign-up screens may read without an account.
create or replace function public.public_site() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('plans', plans, 'trial_days', trial_days, 'features', features, 'site_text', site_text, 'announcement', announcement)
  from public.app_config where id = 1;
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
    'features', c.features,
    'announcement', c.announcement,
    'coach_enabled', c.coach_enabled,
    'coach_daily_limit', c.coach_daily_limit,
    'require_approval_for_paid', c.require_approval_for_paid,
    'display_name', p.display_name)
  from public.profiles p, public.app_config c where p.id = auth.uid() and c.id = 1;
$$;

revoke all on function public.admin_content_save(text,text,jsonb,boolean) from public, anon;
revoke all on function public.admin_content_reset(text,text) from public, anon;
revoke all on function public.admin_set_settings(jsonb) from public, anon;
grant execute on function public.admin_content_save(text,text,jsonb,boolean) to authenticated;
grant execute on function public.admin_content_reset(text,text) to authenticated;
grant execute on function public.admin_set_settings(jsonb) to authenticated;
grant execute on function public.public_site() to anon, authenticated;

-- Photo uploads from the dashboard (public bucket; only managers can add or change files).
insert into storage.buckets (id, name, public) values ('media','media',true) on conflict (id) do update set public = true;
drop policy if exists "media admin insert" on storage.objects;
create policy "media admin insert" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin update" on storage.objects;
create policy "media admin update" on storage.objects for update to authenticated using (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin delete" on storage.objects;
create policy "media admin delete" on storage.objects for delete to authenticated using (bucket_id = 'media' and public.is_admin());
drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects for select using (bucket_id = 'media');
