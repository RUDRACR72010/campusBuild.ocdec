-- ============================================================================
-- CampusBuild — Real Project Invitations (Owner -> Student)
-- ============================================================================
-- Dedicated table so project invitations NEVER conflict with friend requests
-- stored in public.team_invites.
-- ============================================================================

create table if not exists public.project_invitations (
  id uuid primary key default gen_random_uuid(),
  project_id text not null references public.projects(id) on delete cascade,
  from_user_id uuid not null references auth.users(id) on delete cascade,
  to_user_id uuid not null references auth.users(id) on delete cascade,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (project_id, to_user_id)
);

create index if not exists idx_project_invitations_to_user on public.project_invitations (to_user_id);
create index if not exists idx_project_invitations_from_user on public.project_invitations (from_user_id);
create index if not exists idx_project_invitations_project on public.project_invitations (project_id);

alter table public.project_invitations enable row level security;

drop policy if exists "Users can view sent or received project invitations" on public.project_invitations;
create policy "Users can view sent or received project invitations"
  on public.project_invitations for select
  to authenticated
  using (auth.uid() = from_user_id or auth.uid() = to_user_id);

drop policy if exists "Project owners can send project invitations" on public.project_invitations;
create policy "Project owners can send project invitations"
  on public.project_invitations for insert
  to authenticated
  with check (
    auth.uid() = from_user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_invitations.project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Recipients can respond to project invitations" on public.project_invitations;
create policy "Recipients can respond to project invitations"
  on public.project_invitations for update
  to authenticated
  using (auth.uid() = to_user_id);

drop policy if exists "Senders can cancel own project invitations" on public.project_invitations;
create policy "Senders can cancel own project invitations"
  on public.project_invitations for delete
  to authenticated
  using (auth.uid() = from_user_id);

grant select, insert, update, delete on public.project_invitations to authenticated;

-- Allow invited students to join a project's conversation when accepting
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
    or exists (
      select 1 from public.conversations c
      join public.project_invitations inv on inv.project_id = c.project_id
      where c.id = conversation_members.conversation_id
        and inv.to_user_id = auth.uid()
        and inv.status = 'accepted'
        and conversation_members.user_id = auth.uid()
    )
  );

-- Enable Realtime updates for live invitation notifications
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_invitations'
  ) then
    alter publication supabase_realtime add table public.project_invitations;
  end if;
end $$;
