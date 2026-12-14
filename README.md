# Movieee — Fantasy Cinema

A shared 3D cinema world with a responsive web app and a dedicated mobile app.

## Monorepo
- `apps/web`: Next.js landing page, web app, 3D world and Owner console.
- `apps/mobile`: Expo / React Native mobile-first social app.
- `supabase`: PostgreSQL schema, RLS and setup notes.

## Setup
Requirements: Node.js 20+, pnpm 10+, and a Supabase project.

1. `pnpm install`
2. Copy `apps/web/.env.example` to `apps/web/.env.local`.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Run `pnpm dev:web` or `pnpm dev:mobile`.

The web and mobile apps have separate interfaces but share the same Supabase project and identity. The 3D world is rendered with React Three Fiber. The initial scaffold is a functional UI foundation; production video streaming, live multiplayer and voice require provider configuration.

Never expose a Supabase service-role key in either client. Owner authorization uses server-managed `app_metadata.role = "owner"`, never editable user metadata.
