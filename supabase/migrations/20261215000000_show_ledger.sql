alter table public.workspace_show_finance add column ledger jsonb;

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

  insert into public.workspace_show_finance (show_id, fee, expenses, ledger)
  values (p_id, coalesce((p_finance->>'fee')::numeric, 0), coalesce((p_finance->>'expenses')::numeric, 0), p_finance->'ledger')
  on conflict (show_id) do update set
    ledger = coalesce(excluded.ledger, workspace_show_finance.ledger),
    fee = coalesce((p_finance->>'fee')::numeric, workspace_show_finance.fee),
    expenses = coalesce((p_finance->>'expenses')::numeric, workspace_show_finance.expenses)
  returning * into finance;

  perform public.workspace_enqueue(p_id);
  return saved || jsonb_build_object('id', p_id, 'fee', finance.fee, 'expenses', finance.expenses) || jsonb_strip_nulls(jsonb_build_object('ledger', finance.ledger));
end;
$$;
