-- ============================================================================
-- CampusBuild — Security Hardening Patch (Run ONCE in Supabase SQL Editor)
-- ============================================================================
-- Fixes 3 critical RLS vulnerabilities without breaking any app feature:
--   1. Blocks anonymous scraping of student email addresses in public.profiles.
--   2. Blocks random users from self-joining private group/DM conversations.
--   3. Blocks other members from editing or deleting someone else's messages
--      (while keeping emoji reactions and live polls working for everyone).
--   4. Ensures group photo/name updates persist (UPDATE RLS on conversations).
-- ============================================================================

-- 1. Hide public.profiles from anonymous (logged-out) API scraping
revoke select on public.profiles from anon;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
drop policy if exists "Authenticated users can view profiles" on public.profiles;
create policy "Authenticated users can view profiles"
  on public.profiles for select
  to authenticated
  using (true);

-- 2. Restrict conversation_members inserts so strangers cannot self-join private chats
drop policy if exists "Creators or members can add conversation members" on public.conversation_members;
create policy "Creators or members can add conversation members"
  on public.conversation_members for insert
  to authenticated
  with check (
    public.is_conversation_member(conversation_id)
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_members.conversation_id
        and c.created_by = auth.uid()
    )
    or exists (
      select 1 from public.conversations c
      join public.project_requests r on r.project_id = c.project_id
      where c.id = conversation_members.conversation_id
        and r.user_id = auth.uid()
        and r.status = 'accepted'
        and conversation_members.user_id = auth.uid()
    )
  );

-- 3. Prevent other members from modifying/deleting someone else's message text
--    (reactions/polls remain editable by conversation members)
create or replace function public.guard_message_update()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if (new.text is distinct from old.text or new.deleted is distinct from old.deleted)
     and not new.text like '__CB_POLL__:%'
     and old.sender_id is distinct from auth.uid() then
    raise exception 'Only the sender can edit or delete this message';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_message_update on public.messages;
create trigger trg_guard_message_update
  before update on public.messages
  for each row execute procedure public.guard_message_update();

-- 4. Allow group members/admins to update group avatar & details
drop policy if exists "Members can update conversations" on public.conversations;
create policy "Members can update conversations"
  on public.conversations for update
  to authenticated
  using (created_by = auth.uid() or public.is_conversation_member(id))
  with check (created_by = auth.uid() or public.is_conversation_member(id));

grant update on public.conversations to authenticated;
