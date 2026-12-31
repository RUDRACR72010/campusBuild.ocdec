-- ============================================================================
-- CampusBuild — CampusClique Feature Parity Migration
--   1. College-Only Privacy Toggle (profiles.visibility, projects.visibility)
--   2. Collaboration Categories (projects.category: Project/Hackathon/Startup/Research)
--   3. Idea Incubator (project_upvotes + project_comments)
--   4. Project Milestones with Due Dates (project_milestones)
-- ============================================================================
-- Safe to re-run (uses IF NOT EXISTS / DROP POLICY IF EXISTS).
-- ============================================================================

-- 1. Privacy visibility columns
alter table public.profiles
  add column if not exists visibility text not null default 'public'
  check (visibility in ('public', 'college_only'));

alter table public.projects
  add column if not exists visibility text not null default 'public'
  check (visibility in ('public', 'college_only'));

-- 2. Project collaboration category
alter table public.projects
  add column if not exists category text not null default 'Project'
  check (category in ('Project', 'Hackathon', 'Startup', 'Research'));

-- 3. Idea Incubator: Upvotes
create table if not exists public.project_upvotes (
  project_id text not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

alter table public.project_upvotes enable row level security;

drop policy if exists "Upvotes viewable by authenticated" on public.project_upvotes;
create policy "Upvotes viewable by authenticated"
  on public.project_upvotes for select
  to authenticated
  using (true);

drop policy if exists "Users can upvote projects" on public.project_upvotes;
create policy "Users can upvote projects"
  on public.project_upvotes for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove own upvote" on public.project_upvotes;
create policy "Users can remove own upvote"
  on public.project_upvotes for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, delete on public.project_upvotes to authenticated;

-- 4. Idea Incubator: Feedback Comments
create table if not exists public.project_comments (
  id text primary key default ('cmt-' || gen_random_uuid()::text),
  project_id text not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  author_college text not null default '',
  author_avatar text,
  text text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_comments_project on public.project_comments (project_id, created_at asc);

alter table public.project_comments enable row level security;

drop policy if exists "Comments viewable by authenticated" on public.project_comments;
create policy "Comments viewable by authenticated"
  on public.project_comments for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can post comments" on public.project_comments;
create policy "Authenticated users can post comments"
  on public.project_comments for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Authors can delete own comments" on public.project_comments;
create policy "Authors can delete own comments"
  on public.project_comments for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, delete on public.project_comments to authenticated;

-- 5. Team Workspace Milestones
create table if not exists public.project_milestones (
  id text primary key default ('ms-' || gen_random_uuid()::text),
  project_id text not null references public.projects(id) on delete cascade,
  title text not null,
  due_date text not null default '',
  completed boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_milestones_project on public.project_milestones (project_id, created_at asc);

alter table public.project_milestones enable row level security;

drop policy if exists "Team members and owners can view milestones" on public.project_milestones;
create policy "Team members and owners can view milestones"
  on public.project_milestones for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_milestones.project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_requests r
      where r.project_id = project_milestones.project_id and r.user_id = auth.uid() and r.status = 'accepted'
    )
    or exists (
      select 1 from public.project_invitations inv
      where inv.project_id = project_milestones.project_id and inv.to_user_id = auth.uid() and inv.status = 'accepted'
    )
  );

drop policy if exists "Team members and owners can create milestones" on public.project_milestones;
create policy "Team members and owners can create milestones"
  on public.project_milestones for insert
  to authenticated
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_milestones.project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_requests r
      where r.project_id = project_milestones.project_id and r.user_id = auth.uid() and r.status = 'accepted'
    )
    or exists (
      select 1 from public.project_invitations inv
      where inv.project_id = project_milestones.project_id and inv.to_user_id = auth.uid() and inv.status = 'accepted'
    )
  );

drop policy if exists "Team members and owners can update milestones" on public.project_milestones;
create policy "Team members and owners can update milestones"
  on public.project_milestones for update
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_milestones.project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_requests r
      where r.project_id = project_milestones.project_id and r.user_id = auth.uid() and r.status = 'accepted'
    )
    or exists (
      select 1 from public.project_invitations inv
      where inv.project_id = project_milestones.project_id and inv.to_user_id = auth.uid() and inv.status = 'accepted'
    )
  );

drop policy if exists "Team members and owners can delete milestones" on public.project_milestones;
create policy "Team members and owners can delete milestones"
  on public.project_milestones for delete
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_milestones.project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_requests r
      where r.project_id = project_milestones.project_id and r.user_id = auth.uid() and r.status = 'accepted'
    )
    or exists (
      select 1 from public.project_invitations inv
      where inv.project_id = project_milestones.project_id and inv.to_user_id = auth.uid() and inv.status = 'accepted'
    )
  );

grant select, insert, update, delete on public.project_milestones to authenticated;

-- 6. Enable Realtime on new tables
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_upvotes'
  ) then
    alter publication supabase_realtime add table public.project_upvotes;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_comments'
  ) then
    alter publication supabase_realtime add table public.project_comments;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_milestones'
  ) then
    alter publication supabase_realtime add table public.project_milestones;
  end if;
end $$;
