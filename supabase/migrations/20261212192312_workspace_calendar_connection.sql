create table public.workspace_calendar_connection (
  singleton boolean primary key default true check (singleton),
  admin_id uuid not null,
  google_subject text not null,
  google_email text not null,
  refresh_token_ciphertext text not null,
  calendar_id text,
  calendar_name text,
  connection_error text check (connection_error in ('authorization', 'permissions')),
  check ((calendar_id is null) = (calendar_name is null))
);

create table public.workspace_calendar_events (
  show_id text not null references public.workspace_shows(id),
  calendar_id text not null,
  event_id text not null,
  legacy boolean not null default false,
  status_prefix text check (status_prefix in ('TBC/ ', 'CF/ ')),
  created_at timestamptz not null default now(),
  primary key (show_id, calendar_id)
);

alter table public.workspace_calendar_connection enable row level security;
alter table public.workspace_calendar_events enable row level security;
revoke all on public.workspace_calendar_connection, public.workspace_calendar_events from public, anon, authenticated;
grant select, insert, update, delete on public.workspace_calendar_connection, public.workspace_calendar_events to service_role;

create function public.workspace_connect_calendar(
  p_admin_id uuid, p_google_subject text, p_google_email text, p_refresh_token_ciphertext text
) returns boolean language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.workspace_access
    where user_id = p_admin_id and email = p_google_email and role = 'admin' and enabled
  ) then return false; end if;

  insert into public.workspace_calendar_connection (admin_id, google_subject, google_email, refresh_token_ciphertext)
  values (p_admin_id, p_google_subject, p_google_email, p_refresh_token_ciphertext)
  on conflict (singleton) do update set
    refresh_token_ciphertext = excluded.refresh_token_ciphertext, connection_error = null
  where workspace_calendar_connection.admin_id = excluded.admin_id
    and workspace_calendar_connection.google_subject = excluded.google_subject;
  if not found then return false; end if;

  update public.workspace_calendar_jobs set revision = revision + 1,
    attempts = 0, next_attempt = now(), last_error = null
  where pending;
  return true;
end;
$$;

create function public.workspace_select_calendar(
  p_admin_id uuid, p_calendar_id text, p_calendar_name text, p_legacy_calendar_id text
) returns boolean language plpgsql set search_path = '' as $$
declare
  previous_calendar text;
begin
  select calendar_id into previous_calendar
  from public.workspace_calendar_connection
  where singleton and admin_id = p_admin_id for update;
  if not found or not exists (
    select 1 from public.workspace_access where user_id = p_admin_id and role = 'admin' and enabled
  ) then return false; end if;

  if previous_calendar is null and p_legacy_calendar_id is not null then
    insert into public.workspace_calendar_events (show_id, calendar_id, event_id, legacy)
    select show_id, p_legacy_calendar_id,
      'yew' || encode(sha256(convert_to(show_id || ':' || generation::text, 'UTF8')), 'hex'), true
    from public.workspace_calendar_jobs on conflict (show_id, calendar_id) do nothing;
  end if;

  update public.workspace_calendar_connection
  set calendar_id = p_calendar_id, calendar_name = p_calendar_name, connection_error = null
  where singleton;

  perform public.workspace_enqueue(show.id)
  from public.workspace_shows as show
  where (show.details->>'status' in ('To Be Confirmed', 'Confirmed')
    and show.details->>'deleted' is distinct from 'true')
    or exists (select 1 from public.workspace_calendar_events as event where event.show_id = show.id)
  order by show.id;
  return true;
end;
$$;

revoke execute on function public.workspace_connect_calendar(uuid,text,text,text),
  public.workspace_select_calendar(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.workspace_connect_calendar(uuid,text,text,text),
  public.workspace_select_calendar(uuid,text,text,text) to service_role;
