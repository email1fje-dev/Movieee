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

The repository is a working development foundation, not a fully launched streaming service. Before a public launch, configure the dedicated Supabase project and verify migrations, auth redirect URLs, storage limits, backup policies and Owner claims. A production media pipeline (transcoding/adaptive streaming/CDN), synchronized video player integration, full multiplayer avatar movement, complete realtime messaging/friend UI, native mobile auth/data screens, moderation/reporting, load testing and app-store signing/release still need implementation and deployment.

Only upload films and media that you own or are authorized to distribute.
