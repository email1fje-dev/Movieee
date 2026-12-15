drop policy if exists "Watch chat readable by signed-in users" on public.screening_chat_messages;
create policy "Watch chat readable by ticket holders"
on public.screening_chat_messages for select to authenticated
using (
  exists (select 1 from public.screenings s where s.id=screening_id and s.status in ('scheduled','live'))
  and exists (select 1 from public.screening_attendees a where a.screening_id=screening_chat_messages.screening_id and a.user_id=(select auth.uid()))
);
drop policy if exists "Send watch chat as self" on public.screening_chat_messages;
create policy "Send watch chat as ticket holder"
on public.screening_chat_messages for insert to authenticated
with check (
  user_id=(select auth.uid())
  and exists (select 1 from public.screenings s where s.id=screening_id and s.status in ('scheduled','live'))
  and exists (select 1 from public.screening_attendees a where a.screening_id=screening_chat_messages.screening_id and a.user_id=(select auth.uid()))
);
drop policy if exists "Signed-in viewers can read scheduled movie media" on storage.objects;
create policy "Ticket holders can read scheduled movie media"
on storage.objects for select to authenticated
using (
  bucket_id='movie-media'
  and exists (
    select 1 from public.movies m
    join public.screenings s on s.movie_id=m.id
    join public.screening_attendees a on a.screening_id=s.id
    where m.media_path=storage.objects.name
      and s.status in ('scheduled','live')
      and a.user_id=(select auth.uid())
  )
);
