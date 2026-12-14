insert into storage.buckets(id,name,public)
values ('avatars','avatars',true),('movie-posters','movie-posters',true),('movie-media','movie-media',false)
on conflict(id) do nothing;

create policy "Owner reads Movieee storage objects"
on storage.objects for select to authenticated
using (bucket_id in ('avatars','movie-posters','movie-media') and public.is_owner());

create policy "Owner uploads Movieee storage objects"
on storage.objects for insert to authenticated
with check (bucket_id in ('avatars','movie-posters','movie-media') and public.is_owner());

create policy "Owner updates Movieee storage objects"
on storage.objects for update to authenticated
using (bucket_id in ('avatars','movie-posters','movie-media') and public.is_owner())
with check (bucket_id in ('avatars','movie-posters','movie-media') and public.is_owner());

create policy "Owner deletes Movieee storage objects"
on storage.objects for delete to authenticated
using (bucket_id in ('avatars','movie-posters','movie-media') and public.is_owner());
