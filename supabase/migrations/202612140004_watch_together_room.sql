create table if not exists public.screening_chat_messages (
  id uuid primary key default gen_random_uuid(),
  screening_id uuid not null references public.screenings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists screening_chat_room_time on public.screening_chat_messages(screening_id, created_at desc);
alter table public.screening_chat_messages enable row level security;
drop policy if exists "Watch chat readable by signed-in users" on public.screening_chat_messages;
create policy "Watch chat readable by signed-in users"
on public.screening_chat_messages for select to authenticated
using (exists (select 1 from public.screenings s where s.id = screening_id and s.status in ('scheduled','live')));
drop policy if exists "Send watch chat as self" on public.screening_chat_messages;
create policy "Send watch chat as self"
on public.screening_chat_messages for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (select 1 from public.screenings s where s.id = screening_id and s.status in ('scheduled','live'))
);
drop policy if exists "Screening host controls playback" on public.screening_watch_state;
drop policy if exists "Room admins control playback" on public.screening_watch_state;
create policy "Room admins control playback"
on public.screening_watch_state for all to authenticated
using (
  coalesce(auth.jwt()->'app_metadata'->>'role' in ('owner','admin'), false)
  or exists (select 1 from public.screenings s where s.id = screening_id and s.created_by = auth.uid())
)
with check (
  coalesce(auth.jwt()->'app_metadata'->>'role' in ('owner','admin'), false)
  or exists (select 1 from public.screenings s where s.id = screening_id and s.created_by = auth.uid())
);
drop policy if exists "Signed-in viewers can read scheduled movie media" on storage.objects;
create policy "Signed-in viewers can read scheduled movie media"
on storage.objects for select to authenticated
using (
  bucket_id = 'movie-media'
  and exists (
    select 1 from public.movies m
    join public.screenings s on s.movie_id = m.id
    where m.media_path = storage.objects.name
      and s.status in ('scheduled','live')
  )
);
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'screening_chat_messages') then
    alter publication supabase_realtime add table public.screening_chat_messages;
  end if;
end $$;
grant select, insert on public.screening_chat_messages to authenticated;
