-- ============================================================================
-- CampusBuild — Chat Photo & Video Storage Bucket (WhatsApp-style media)
-- ============================================================================
-- Run this once in Supabase SQL Editor to enable live photo & video uploads
-- in Group Chats and Direct Messages (up to 25 MB per file).
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-media',
  'chat-media',
  true,
  26214400,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set public = true, file_size_limit = 26214400;

drop policy if exists "Public read chat media" on storage.objects;
create policy "Public read chat media"
  on storage.objects for select
  using (bucket_id = 'chat-media');

drop policy if exists "Authenticated upload own chat media" on storage.objects;
create policy "Authenticated upload own chat media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own chat media" on storage.objects;
create policy "Users delete own chat media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
