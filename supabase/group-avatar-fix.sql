-- ============================================================================
-- CampusBuild — Allow Group Members/Admins to Update Group Photo & Details
-- ============================================================================
-- Fixes the bug where editing a group chat DP reverted after a few seconds
-- because public.conversations had no UPDATE RLS policy / GRANT.
-- ============================================================================

drop policy if exists "Members can update conversations" on public.conversations;
create policy "Members can update conversations"
  on public.conversations for update
  to authenticated
  using (created_by = auth.uid() or public.is_conversation_member(id))
  with check (created_by = auth.uid() or public.is_conversation_member(id));

grant update on public.conversations to authenticated;
