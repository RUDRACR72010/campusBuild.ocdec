-- ============================================================================
-- CampusBuild — Enable PDF/Doc Attachments + Realtime on team_invites & DMs
-- ============================================================================
-- Run this once in Supabase SQL Editor. Safe to re-run.
-- ============================================================================

-- Allow PDFs, Office docs, TXT, CSV, and ZIPs in chat-media bucket
update storage.buckets
set allowed_mime_types = null, file_size_limit = 26214400
where id = 'chat-media';

-- Enable Realtime on team_invites, conversations, and conversation_members
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'team_invites'
  ) then
    alter publication supabase_realtime add table public.team_invites;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversation_members'
  ) then
    alter publication supabase_realtime add table public.conversation_members;
  end if;
end $$;
