create function public.workspace_delete_contact(p_id text) returns text[]
language plpgsql security invoker set search_path = '' as $$
declare
  contact_name text;
  member_keys text[] := array[p_id];
begin
  -- Share the show-write lock so a roster update cannot interleave with cleanup.
  perform 1 from public.workspace_settings where singleton for update;
  select details->>'name' into contact_name from public.workspace_contacts where id = p_id for update;

  if contact_name is not null and not exists (
    select 1 from public.workspace_contacts
    where id <> p_id and (id = contact_name or details->>'name' = contact_name)
  ) then
    member_keys := array_append(member_keys, contact_name);
  end if;

  update public.workspace_shows
    set details = jsonb_set(details, '{members}', (details->'members') - member_keys)
    where jsonb_typeof(details->'members') = 'array' and (details->'members') ?| member_keys;

  delete from public.workspace_contact_bank where contact_id = p_id;
  delete from public.workspace_contacts where id = p_id;

  return member_keys;
end;
$$;

revoke execute on function public.workspace_delete_contact(text) from public, anon, authenticated;
grant execute on function public.workspace_delete_contact(text) to service_role;
