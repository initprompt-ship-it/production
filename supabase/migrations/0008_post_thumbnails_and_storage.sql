alter table public.initprompt_posts
  add column if not exists thumbnail_path text;

grant update (thumbnail_path) on public.initprompt_posts to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'initprompt-thumbnails',
  'initprompt-thumbnails',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

grant select on storage.objects to anon, authenticated;
grant insert, delete on storage.objects to authenticated;

drop policy if exists "Public can read InitPrompt thumbnails" on storage.objects;
create policy "Public can read InitPrompt thumbnails"
  on storage.objects for select
  to public
  using (bucket_id = 'initprompt-thumbnails');

drop policy if exists "Admins can upload InitPrompt thumbnails" on storage.objects;
create policy "Admins can upload InitPrompt thumbnails"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'initprompt-thumbnails'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Admins can delete InitPrompt thumbnails" on storage.objects;
create policy "Admins can delete InitPrompt thumbnails"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'initprompt-thumbnails'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
