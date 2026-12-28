-- ============================================================================
-- CampusBuild — Phase 4 Supabase Storage Buckets & Policies
-- ============================================================================
-- Creates public read / authenticated upload buckets for:
--   1. avatars
--   2. project-covers
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  ('project-covers', 'project-covers', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true;

drop policy if exists "Public read campusbuild images" on storage.objects;
create policy "Public read campusbuild images"
  on storage.objects for select
  using (bucket_id in ('avatars', 'project-covers'));

drop policy if exists "Authenticated upload own campusbuild images" on storage.objects;
create policy "Authenticated upload own campusbuild images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('avatars', 'project-covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users update own campusbuild images" on storage.objects;
create policy "Users update own campusbuild images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('avatars', 'project-covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own campusbuild images" on storage.objects;
create policy "Users delete own campusbuild images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('avatars', 'project-covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
