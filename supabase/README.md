# Supabase setup

1. Create a Supabase project and run the migration in `migrations/`.
2. Create Storage buckets: `avatars` (public read, owner write), `movie-posters` (public read, owner write), and `movie-media` (private; serve with signed URLs or a dedicated streaming provider).
3. Configure Auth redirect URLs for web and mobile.
4. Set the Owner user's `app_metadata.role = "owner"` only from a trusted Supabase admin environment after the account exists.

Do not expose a service-role key in either client app. The initial scaffold does not configure actual video streaming or voice services.
