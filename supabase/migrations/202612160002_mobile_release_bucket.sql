-- Public bucket for the Android installer linked from the CHERA website.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chera-app-releases', 'chera-app-releases', true, 250000000, array['application/vnd.android.package-archive'])
on conflict (id) do update set public = true, file_size_limit = 250000000,
  allowed_mime_types = array['application/vnd.android.package-archive'];
