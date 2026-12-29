create function public.workspace_enqueue_calendar_detail_changes() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  old_row jsonb;
  new_row jsonb;
  record_id text;
  member_keys text[];
begin
  if tg_op <> 'INSERT' then old_row := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then new_row := to_jsonb(new); end if;
  record_id := coalesce(new_row->>'id', old_row->>'id');

  if tg_table_name = 'workspace_songs' then
    if exists (select 1 from public.workspace_settings where singleton and 'setlist' = any(team_fields)) then
      perform public.workspace_enqueue(id)
      from public.workspace_shows
      where not (details @> '{"deleted":true}')
        and details->'setlist' @> jsonb_build_array(jsonb_build_object('songId', record_id))
      order by id;
    end if;
  elsif (old_row->'details'->'name', old_row->'details'->'roles')
      is distinct from (new_row->'details'->'name', new_row->'details'->'roles')
    and exists (select 1 from public.workspace_settings where singleton and 'members' = any(team_fields))
  then
    member_keys := array_remove(array[record_id, old_row->'details'->>'name', new_row->'details'->>'name'], null);
    perform public.workspace_enqueue(id)
    from public.workspace_shows
    where not (details @> '{"deleted":true}') and (details->'members') ?| member_keys
    order by id;
  end if;

  return null;
end;
$$;

revoke execute on function public.workspace_enqueue_calendar_detail_changes() from public, anon, authenticated;
grant execute on function public.workspace_enqueue_calendar_detail_changes() to service_role;

create trigger workspace_calendar_song_change
after insert or update or delete on public.workspace_songs
for each row execute function public.workspace_enqueue_calendar_detail_changes();

create trigger workspace_calendar_contact_change
after insert or update or delete on public.workspace_contacts
for each row execute function public.workspace_enqueue_calendar_detail_changes();

create or replace function public.workspace_delete_contact(p_id text) returns text[]
language plpgsql security invoker set search_path = '' as $$
declare
  contact_name text;
  affected_ids text[];
  member_keys text[] := array[p_id];
begin
  perform 1 from public.workspace_settings where singleton for update;
  select details->>'name' into contact_name from public.workspace_contacts where id = p_id for update;

  if contact_name is not null and not exists (
    select 1 from public.workspace_contacts
    where id <> p_id and (id = contact_name or details->>'name' = contact_name)
  ) then
    member_keys := array_append(member_keys, contact_name);
  end if;

  with updated as (
    update public.workspace_shows
    set details = jsonb_set(details, '{members}', (details->'members') - member_keys)
    where jsonb_typeof(details->'members') = 'array' and (details->'members') ?| member_keys
    returning id
  )
  select array_agg(id order by id) into affected_ids from updated;

  if exists (select 1 from public.workspace_settings where singleton and 'members' = any(team_fields)) then
    perform public.workspace_enqueue(id) from unnest(affected_ids) as show(id) order by id;
  end if;

  delete from public.workspace_contact_bank where contact_id = p_id;
  delete from public.workspace_contacts where id = p_id;
  return member_keys;
end;
$$;

-- Refresh existing event payloads when the worker next runs.
select public.workspace_enqueue(id) from public.workspace_shows order by id;
