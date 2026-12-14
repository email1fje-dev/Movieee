# Edge Functions

## screening-dispatcher

Deploy `screening-dispatcher` and set these function secrets:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `MOVIEEE_CRON_SECRET`

Configure a trusted scheduled HTTP invocation once per minute:
- Method: POST
- URL: `https://<project-ref>.supabase.co/functions/v1/screening-dispatcher`
- Header: `Authorization: Bearer <MOVIEEE_CRON_SECRET>`

The function uses server time to move due screenings from `scheduled` to `live`, and due live screenings to `completed`. Supabase Realtime can broadcast the resulting row changes. This coordinates screening state; actual licensed video delivery and synchronized player playback must be connected separately.
