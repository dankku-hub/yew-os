create or replace function public.workspace_save_show(
  p_id text, p_details jsonb, p_finance jsonb, p_mode text
) returns jsonb language plpgsql set search_path = '' as $$
declare
  saved jsonb;
  finance public.workspace_show_finance;
begin
  -- Serialize show edits with visibility changes.
  perform 1 from public.workspace_settings where singleton for update;
  if exists (select 1 from public.workspace_shows where id = p_id and details @> '{"deleted":true}') then
    if p_mode = 'import' then return null; end if;
    raise exception 'Show has already been deleted' using errcode = 'P0002';
  end if;
  if p_mode = 'patch' then
    update public.workspace_shows set details = details || p_details
    where id = p_id returning details into strict saved;
  elsif p_mode = 'import' then
    insert into public.workspace_shows (id, details) values (p_id, p_details)
    on conflict do nothing returning details into saved;
    if not found then return null; end if;
  else
    insert into public.workspace_shows (id, details) values (p_id, p_details)
    on conflict (id) do update set details = workspace_shows.details || excluded.details
    returning details into saved;
  end if;

  insert into public.workspace_show_finance (show_id, fee, expenses)
  values (p_id, coalesce((p_finance->>'fee')::numeric, 0), coalesce((p_finance->>'expenses')::numeric, 0))
  on conflict (show_id) do update set
    fee = coalesce((p_finance->>'fee')::numeric, workspace_show_finance.fee),
    expenses = coalesce((p_finance->>'expenses')::numeric, workspace_show_finance.expenses)
  returning * into finance;

  perform public.workspace_enqueue(p_id);
  return saved || jsonb_build_object('id', p_id, 'fee', finance.fee, 'expenses', finance.expenses);
end;
$$;

create function public.workspace_delete_show(p_id text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  previous jsonb;
  photos jsonb;
begin
  -- Serialize against show saves and visibility updates.
  perform 1 from public.workspace_settings where singleton for update;
  select details into previous from public.workspace_shows where id = p_id for update;
  if not found then return '[]'::jsonb; end if;
  photos := coalesce(previous->'photoIds', '[]'::jsonb);
  if previous @> '{"deleted":true}' then return photos; end if;

  -- Keep the ID for Calendar reconciliation and to prevent legacy re-imports.
  update public.workspace_shows
    set details = jsonb_build_object('deleted', true, 'photoIds', photos)
    where id = p_id;
  delete from public.workspace_show_finance where show_id = p_id;
  perform public.workspace_enqueue(p_id);
  return photos;
end;
$$;

revoke execute on function public.workspace_delete_show(text) from public, anon, authenticated;
grant execute on function public.workspace_delete_show(text) to service_role;
