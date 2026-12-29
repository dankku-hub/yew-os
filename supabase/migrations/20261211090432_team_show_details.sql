alter table public.workspace_settings
  add column team_tag_options jsonb,
  drop constraint workspace_settings_team_fields_check,
  add constraint workspace_settings_team_fields_check check (
    team_fields <@ array['teamName','date','time','soundCheckTime','venue','venueMapUrl','showType','status',
      'city','durationMinutes','hotel','hotelMapUrl','setlist','members']
  ),
  alter column team_fields set default array['teamName','date','status','setlist','members'];

update public.workspace_settings
set team_fields = array(select distinct unnest(team_fields || array['setlist','members']))
where singleton;
