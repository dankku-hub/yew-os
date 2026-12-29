create table public.workspace_access (
  email text primary key check (email = lower(trim(email))),
  user_id uuid unique references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'team')),
  enabled boolean not null default true
);

create table public.workspace_settings (
  singleton boolean primary key default true check (singleton),
  team_fields text[] not null default array['teamName', 'date', 'status']
    check (team_fields <@ array['teamName','date','time','soundCheckTime','venue','venueMapUrl','showType','status'])
);
insert into public.workspace_settings default values;

create table public.workspace_shows (
  id text primary key,
  details jsonb not null check (jsonb_typeof(details) = 'object' and not (details ?| array['fee','expenses']))
);

create table public.workspace_show_finance (
  show_id text primary key references public.workspace_shows(id),
  fee numeric not null check (fee >= 0),
  expenses numeric not null check (expenses >= 0)
);

create table public.workspace_contacts (
  id text primary key,
  details jsonb not null check (not (details ?| array['bankName','accountName','accountNumber']))
);

create table public.workspace_contact_bank (
  contact_id text primary key references public.workspace_contacts(id),
  bank_name text not null,
  account_name text not null,
  account_number text not null
);

create table public.workspace_calendar_jobs (
  show_id text primary key references public.workspace_shows(id),
  revision bigint not null default 1,
  generation integer not null default 0,
  pending boolean not null default true,
  attempts integer not null default 0,
  next_attempt timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  last_error text
);

-- Only server-side callers can use these tables. The app verifies the live
-- allowlist before accessing them, and projects Team fields before serialization.
alter table public.workspace_access enable row level security;
alter table public.workspace_settings enable row level security;
alter table public.workspace_shows enable row level security;
alter table public.workspace_show_finance enable row level security;
alter table public.workspace_contacts enable row level security;
alter table public.workspace_contact_bank enable row level security;
alter table public.workspace_calendar_jobs enable row level security;
revoke all on public.workspace_access, public.workspace_settings, public.workspace_shows,
  public.workspace_show_finance, public.workspace_contacts, public.workspace_contact_bank,
  public.workspace_calendar_jobs from public, anon, authenticated;
grant select, insert, update, delete on public.workspace_access, public.workspace_settings,
  public.workspace_shows, public.workspace_show_finance, public.workspace_contacts,
  public.workspace_contact_bank, public.workspace_calendar_jobs to service_role;

create function public.workspace_enqueue(p_id text) returns void
language sql set search_path = '' as $$
  insert into public.workspace_calendar_jobs (show_id) values (p_id)
  on conflict (show_id) do update set
    revision = workspace_calendar_jobs.revision + 1, pending = true,
    attempts = 0, next_attempt = now(), last_error = null;
$$;

create function public.workspace_save_show(
  p_id text, p_details jsonb, p_finance jsonb, p_mode text
) returns jsonb language plpgsql set search_path = '' as $$
declare
  saved jsonb;
  finance public.workspace_show_finance;
begin
  -- Serialize show edits with visibility changes.
  perform 1 from public.workspace_settings where singleton for update;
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

create function public.workspace_save_contact(p_contact jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  insert into public.workspace_contacts (id, details)
  values (p_contact->>'id', p_contact - array['id','bankName','accountName','accountNumber'])
  on conflict (id) do update set details = excluded.details;
  insert into public.workspace_contact_bank (contact_id, bank_name, account_name, account_number)
  values (p_contact->>'id', p_contact->>'bankName', p_contact->>'accountName', p_contact->>'accountNumber')
  on conflict (contact_id) do update set bank_name = excluded.bank_name,
    account_name = excluded.account_name, account_number = excluded.account_number;
end;
$$;

create function public.workspace_set_team_fields(p_fields text[]) returns void
language plpgsql set search_path = '' as $$
begin
  update public.workspace_settings set team_fields = p_fields where singleton;
  perform public.workspace_enqueue(id) from public.workspace_shows order by id;
end;
$$;

create function public.workspace_claim_calendar_job()
returns setof public.workspace_calendar_jobs
language sql set search_path = '' as $$
  update public.workspace_calendar_jobs set
    lease_until = now() + interval '2 minutes', lease_token = gen_random_uuid()
  where show_id = (
    select show_id from public.workspace_calendar_jobs
    where pending and attempts < 8 and next_attempt <= now()
      and (lease_until is null or lease_until < now())
    order by next_attempt, show_id limit 1 for update skip locked
  ) returning *;
$$;

create function public.workspace_finish_calendar_job(
  p_id text, p_token uuid, p_revision bigint, p_removed boolean, p_error text, p_generation integer
) returns void language sql set search_path = '' as $$
  update public.workspace_calendar_jobs set
    lease_until = null, lease_token = null,
    generation = greatest(generation, p_generation) + case when p_removed then 1 else 0 end,
    pending = revision <> p_revision or p_error is not null,
    last_error = case when revision = p_revision then p_error end,
    attempts = case when revision = p_revision and p_error is not null then attempts + 1 else 0 end,
    next_attempt = case when revision = p_revision and p_error is not null
      then now() + make_interval(secs => least(3600, 30 * (2 ^ attempts)::int))
      else now() end
  where show_id = p_id and lease_token = p_token;
$$;

revoke execute on function public.workspace_enqueue(text),
  public.workspace_save_show(text,jsonb,jsonb,text), public.workspace_save_contact(jsonb),
  public.workspace_set_team_fields(text[]), public.workspace_claim_calendar_job(),
  public.workspace_finish_calendar_job(text,uuid,bigint,boolean,text,integer)
  from public, anon, authenticated;
grant execute on function public.workspace_enqueue(text),
  public.workspace_save_show(text,jsonb,jsonb,text), public.workspace_save_contact(jsonb),
  public.workspace_set_team_fields(text[]), public.workspace_claim_calendar_job(),
  public.workspace_finish_calendar_job(text,uuid,bigint,boolean,text,integer) to service_role;
