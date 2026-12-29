alter table public.workspace_settings
  drop constraint workspace_settings_team_fields_check,
  add constraint workspace_settings_team_fields_check check (
    team_fields <@ array['teamName','date','time','soundCheckTime','venue','venueMapUrl','showType','status',
      'city','durationMinutes','hotel','hotelMapUrl','setlist','members','notes','photos']
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('workspace-show-photos', 'workspace-show-photos', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
