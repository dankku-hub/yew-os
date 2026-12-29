# YEW OS workspace setup

Use Node.js 22 or newer. Set up a development Supabase project and Google Cloud OAuth client before promoting the same configuration to production.

## Google Login

1. Apply the [workspace migration](../supabase/migrations/202612110001_workspace.sql) and the [song library migration](../supabase/migrations/20261211085038_workspace_song_library.sql) to the development Supabase project. Enable Google as the only interactive sign-in provider for this project. Set the Google OAuth client's authorized redirect URI to the Supabase callback shown in the provider settings.
2. Add the full app callback URL, such as `https://yew.example.com/auth/callback`, to the Supabase redirect allowlist. Set the Supabase Site URL to the app origin.
3. Set these server environment variables. Use separate values in each deployed environment.

| Variable | Value |
|---|---|
| `WORKSPACE_URL` | Canonical app origin, including scheme and dev port if any |
| `WORKSPACE_OWNER_EMAIL` | Verified Google email for the first Admin |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key or server secret key |

4. Sign in at `/login` as the owner. Open **Settings → Manage users, Team visibility and Calendar**. Add a test Team email, sign in with it in another browser session, and check both `/team/shows` and direct access to `/admin`. Disable that email and reload as Team to verify withdrawal.
5. To import legacy shows, open the access page in the original browser profile and under the same origin. Select the shows to import. Existing database records with the same ID are skipped. Imported jobs use the current visibility settings when the worker processes them.

Show records, contacts, and the song library use Supabase in the connected workspace. Existing song IDs from the Admin browser are copied into the shared library when the Admin workspace opens. The Show name visibility setting uses the same title shown in Admin. Existing prototype modules still use browser storage. New show images use the private Supabase bucket created by [the Notes and photos migration](../supabase/migrations/20261211092433_team_notes_and_photos.sql). For older images, open the show in the Admin browser that uploaded them and use **Sync images from this browser**. Enable **Notes** or **Show images** under Team visibility to share those fields. Use development mode with the workspace variables unset for the original isolated prototype.

## Shared Google Calendar

1. Apply the [Calendar connection migration](../supabase/migrations/20261212192312_workspace_calendar_connection.sql) and any earlier workspace migrations that are still pending.
2. Enable the **Google Calendar API** in Google Cloud. Create a separate OAuth client of type **Web application**. Under **Authorized redirect URIs**, register the exact app URL plus `/auth/calendar/callback`. For this workspace locally, use `http://127.0.0.1:3000/auth/calendar/callback`. For a Google OAuth app in Testing, add the connecting Admin as a test user. Use a long-lived OAuth configuration for the live connection. Google refresh tokens for External applications in Testing can expire after seven days when Calendar scopes are requested. See [Google OAuth token expiration](https://developers.google.com/identity/protocols/oauth2#expiration).
3. Set these server variables in addition to the Google Login variables above. Use `openssl rand -base64 32` for the token key and `openssl rand -hex 32` for the worker secret. Keep the token key stable across deploys. If it changes, the Admin will need to reconnect.

| Variable | Value |
|---|---|
| `GOOGLE_CALENDAR_CLIENT_ID` | Calendar OAuth client ID |
| `GOOGLE_CALENDAR_CLIENT_SECRET` | Calendar OAuth client secret |
| `GOOGLE_CALENDAR_TOKEN_KEY` | Base64-encoded 32-byte key for encrypting the refresh token |
| `CALENDAR_WORKER_SECRET` | Random server-only secret shared with the scheduler |

4. Sign in at `/admin/access` as the Admin who will connect the calendar. Use **เชื่อม Google Calendar**, authorize with the same Google account, then choose and confirm a writable test calendar. A secondary calendar lets the owner share the show schedule separately from their personal calendar. Other Admins can create shows and retry jobs without Google Calendar write access. Manage the team's view permissions in Google Calendar.
5. Saving show changes starts the Calendar queue in the background. To run the queue manually, POST to `http://127.0.0.1:3000/api/calendar-sync` with the `Authorization: Bearer <CALENDAR_WORKER_SECRET>` header. Set the token in your shell without printing it. For a hosted app, enable `pg_cron` and `pg_net` in Supabase and add `yew_calendar_worker_url` and `yew_calendar_worker_secret` to Vault. Use the full hosted HTTPS URL including `/api/calendar-sync` as the first secret. Schedule the POST every minute after confirming the test calendar.

```sql
select cron.schedule('yew-calendar-sync', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'yew_calendar_worker_url'),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'yew_calendar_worker_secret'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$job$);
```

The Calendar section in Admin shows pending and failed jobs. The queue keeps retrying temporary failures with a delay and keeps work pending when Google requires the Admin to reconnect. TBC and Confirmed shows use the same event as details change. Completed shows keep the last displayed prefix and stay in their existing calendar after a destination change. Cancelling or deleting a show, or hiding its date, removes its event. Descriptions follow Team visibility, including the same setlist text as Copy song list. The Calendar receives no fee, expenses, banking data, or image files.

If an installation used a fixed destination with `GOOGLE_CALENDAR_ID`, keep that variable set for the first selection and give the connecting Admin edit access to the old calendar. The first selection links existing event IDs to that calendar so the queue can update them or move them. The former `GOOGLE_CALENDAR_REFRESH_TOKEN` is no longer needed.
