create or replace function public.admin_delete_member(target uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can do this'; end if;
  if target = auth.uid() then raise exception 'You cannot delete your own account here'; end if;
  if exists(select 1 from public.profiles where id = target and is_admin) then raise exception 'Remove the manager role first'; end if;
  delete from auth.users where id = target;
end $$;
revoke all on function public.admin_delete_member(uuid) from public, anon;
grant execute on function public.admin_delete_member(uuid) to authenticated;
