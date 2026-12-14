# Movieee — Fantasy Cinema

Movieee is a bilingual fantasy-cinema platform monorepo. It contains a responsive Next.js web app, an Expo mobile app, and Supabase schema/functions.

## Workspace

- `apps/web` — public landing page, 3D cinema world, web app, sign-in flow and Owner console.
- `apps/mobile` — Expo / React Native companion app.
- `supabase/migrations` — database schema, row-level security, storage policies and live-cinema primitives.
- `supabase/functions` — scheduled screening and announcement dispatcher.

## Requirements

- Node.js 20+
- pnpm 10+
- A dedicated Supabase project for Movieee

## Local setup

1. Install dependencies: `pnpm install`
2. Copy `apps/web/.env.example` to `apps/web/.env.local`.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Copy `apps/mobile/.env.example` into the Expo environment and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
5. Start the web app with `pnpm dev:web`; start Expo with `pnpm dev:mobile`.

## Deploy the website and web app to Railway

The repository includes a root `Dockerfile` for the monorepo web service. Railway can build it directly from the repository root.

1. Create a new Railway project and add a service from the GitHub repository `email1fje-dev/Movieee`, branch `main`.
2. Leave the service root directory empty (repository root) so the Docker build can access the pnpm workspace.
3. Railway detects the root `Dockerfile`. The container builds `@movieee/web` and starts Next.js on Railway's injected `PORT`.
4. Add these public web variables to the Railway service:
   - `NEXT_PUBLIC_SUPABASE_URL` — URL of the dedicated Movieee Supabase project.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — that project's publishable/anon key.
5. Set the Railway healthcheck path to `/api/health`. The endpoint returns a small JSON health response.
6. Generate a Railway domain and open it to verify the landing page, then test `/app`, `/login` and `/admin`.

The same web service serves the public marketing homepage at `/`, the web app at `/app`, the Owner console at `/admin`, and the download page at `/download`.

Do not add a Supabase service-role key to `NEXT_PUBLIC_*` variables or expose it in the browser. The service-role key belongs only in a trusted server-side secret if a future server feature explicitly requires it. Do not reuse another app's Supabase project.

## Mobile app

The Expo app is part of this monorepo but is not a Railway web service. Build and distribute it with an Expo-compatible native build workflow (for example, EAS Build). Configure `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in the Expo build environment.

## Supabase setup

Use a new, dedicated Supabase project. Do not apply these migrations to another app's database.

Apply the SQL files in `supabase/migrations` in timestamp order, or use the Supabase CLI with this repository linked to the dedicated project. Configure the Auth redirect URL to include the web callback and the mobile `movieee://auth/callback` scheme.

The Owner role must be granted by a trusted server/admin process through `app_metadata.role = "owner"`. Never expose a service-role key in browser or mobile code. The blue verification badge is controlled by trusted profile data and is not user-editable.

## Live cinema data

The live-cinema migration adds:
- unique seat reservations per screening;
- per-screening user presence with bounded positions and a free-roam/cinema mode;
- a host-controlled shared playback state;
- Realtime publication for attendee and presence changes;
- a guard that prevents the sender from accepting their own friend request.

The web lobby reads scheduled/live screenings and subscribes to seat-reservation changes. It requires a signed-in user and the live-cinema migration to be applied.

## CI

GitHub Actions runs the web TypeScript check and production build on pushes and pull requests.

## Production integrations still required

The repository is a deployable web foundation, not yet a fully launched streaming service. Before a public launch, configure the dedicated Supabase project and verify migrations, auth redirect URLs, storage limits, backup policies and Owner claims. A production media pipeline (transcoding/adaptive streaming/CDN), synchronized video player integration, full multiplayer avatar movement, complete realtime messaging/friend UI, native mobile auth/data screens, moderation/reporting, load testing and app-store signing/release still need implementation and deployment.

Only upload films and media that you own or are authorized to distribute.
