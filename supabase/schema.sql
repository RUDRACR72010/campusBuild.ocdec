-- ============================================================================
-- CampusBuild — Complete Real-World Supabase Schema (Auth + DB + Realtime Chat)
-- ============================================================================
-- Run this entire script ONCE in your Supabase Dashboard:
--   SQL Editor -> New query -> Paste -> Run
-- Safe to re-run (uses IF NOT EXISTS / DROP POLICY IF EXISTS).
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (public directory of real students)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text not null default 'Student',
  username text unique,
  college text not null default 'Your College',
  skills text[] not null default array['Frontend']::text[],
  bio text not null default 'Building real-world student projects and looking to collaborate across colleges.',
  github_url text not null default '',
  avatar_url text,
  availability text not null default 'Open to team up',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
drop policy if exists "Authenticated users can view profiles" on public.profiles;
create policy "Authenticated users can view profiles"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  fallback_username text;
begin
  fallback_username := lower(regexp_replace(split_part(coalesce(new.email, new.id::text), '@', 1), '[^a-z0-9._]', '', 'g'));
  insert into public.profiles (id, email, name, username, college, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email, 'student'), '@', 1)),
    coalesce(nullif(new.raw_user_meta_data->>'username', ''), fallback_username || '.' || substr(new.id::text, 1, 4)),
    coalesce(nullif(new.raw_user_meta_data->>'college', ''), 'Your College'),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. PROJECTS
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id text primary key default ('proj-' || gen_random_uuid()::text),
  owner_id uuid references auth.users(id) on delete set null,
  title text not null,
  summary text not null,
  description text not null,
  image text,
  college text not null default 'Your College',
  owner_name text not null,
  owner_handle text not null,
  owner_avatar text,
  owner_skills text[] not null default '{}'::text[],
  looking_for text[] not null default '{}'::text[],
  team_slots jsonb not null default '[]'::jsonb,
  members_count int not null default 1 check (members_count >= 1),
  max_members int not null default 4 check (max_members between 2 and 12),
  stage text not null default 'Idea' check (stage in ('Idea', 'Building', 'Prototype')),
  timeline text not null default '4–6 weeks',
  created_at timestamptz not null default now()
);

create index if not exists idx_projects_created_at on public.projects (created_at desc);
create index if not exists idx_projects_owner_id on public.projects (owner_id);

alter table public.projects enable row level security;

drop policy if exists "Projects are viewable by everyone" on public.projects;
create policy "Projects are viewable by everyone"
  on public.projects for select
  using (true);

drop policy if exists "Authenticated users can create projects" on public.projects;
create policy "Authenticated users can create projects"
  on public.projects for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can update own projects" on public.projects;
create policy "Owners can update own projects"
  on public.projects for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can delete own projects" on public.projects;
create policy "Owners can delete own projects"
  on public.projects for delete
  to authenticated
  using (auth.uid() = owner_id);

-- ----------------------------------------------------------------------------
-- 3. PROJECT JOIN REQUESTS
-- ----------------------------------------------------------------------------
create table if not exists public.project_requests (
  id uuid primary key default gen_random_uuid(),
  project_id text not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (project_id, user_id)
);

create index if not exists idx_project_requests_user on public.project_requests (user_id);
create index if not exists idx_project_requests_project on public.project_requests (project_id);

alter table public.project_requests enable row level security;

drop policy if exists "Users can view own requests or requests for their projects" on public.project_requests;
create policy "Users can view own requests or requests for their projects"
  on public.project_requests for select
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.projects p
      where p.id = project_requests.project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can create own join requests" on public.project_requests;
create policy "Users can create own join requests"
  on public.project_requests for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can withdraw own join requests" on public.project_requests;
create policy "Users can withdraw own join requests"
  on public.project_requests for delete
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Project owners can update request status" on public.project_requests;
create policy "Project owners can update request status"
  on public.project_requests for update
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_requests.project_id and p.owner_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 4. TEAM INVITES
-- ----------------------------------------------------------------------------
create table if not exists public.team_invites (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references auth.users(id) on delete cascade,
  to_teammate_id text not null,
  to_name text not null,
  project_id text references public.projects(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (from_user_id, to_teammate_id)
);

create index if not exists idx_team_invites_from_user on public.team_invites (from_user_id);

alter table public.team_invites enable row level security;

drop policy if exists "Users can view own sent or received invites" on public.team_invites;
create policy "Users can view own sent or received invites"
  on public.team_invites for select
  to authenticated
  using (auth.uid() = from_user_id or auth.uid()::text = to_teammate_id);

drop policy if exists "Users can create own sent invites" on public.team_invites;
create policy "Users can create own sent invites"
  on public.team_invites for insert
  to authenticated
  with check (auth.uid() = from_user_id);

drop policy if exists "Users can delete own sent invites" on public.team_invites;
create policy "Users can delete own sent invites"
  on public.team_invites for delete
  to authenticated
  using (auth.uid() = from_user_id);

-- ----------------------------------------------------------------------------
-- 5. REAL-TIME CONVERSATIONS, MEMBERS & MESSAGES
-- ----------------------------------------------------------------------------
create table if not exists public.conversations (
  id text primary key default ('conv-' || gen_random_uuid()::text),
  project_id text references public.projects(id) on delete set null,
  name text not null,
  subtitle text not null default '',
  description text not null default '',
  avatar text,
  is_direct boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id text not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'Member',
  is_admin boolean not null default false,
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id text primary key default ('msg-' || gen_random_uuid()::text),
  conversation_id text not null references public.conversations(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  sender_name text not null,
  sender_college text not null default '',
  sender_avatar text,
  text text not null,
  reply_to_id text,
  reply_to_sender text,
  reply_to_text text,
  reactions jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_conv_members_user on public.conversation_members (user_id);
create index if not exists idx_messages_conv_created on public.messages (conversation_id, created_at asc);

-- Helper to check membership without recursive RLS
create or replace function public.is_conversation_member(conv_id text)
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = conv_id and cm.user_id = auth.uid()
  );
$$;

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Members can view conversations" on public.conversations;
create policy "Members can view conversations"
  on public.conversations for select
  to authenticated
  using (created_by = auth.uid() or public.is_conversation_member(id));

drop policy if exists "Authenticated users can create conversations" on public.conversations;
create policy "Authenticated users can create conversations"
  on public.conversations for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "Members can view conversation members" on public.conversation_members;
create policy "Members can view conversation members"
  on public.conversation_members for select
  to authenticated
  using (user_id = auth.uid() or public.is_conversation_member(conversation_id));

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

drop policy if exists "Members can update own read timestamp" on public.conversation_members;
create policy "Members can update own read timestamp"
  on public.conversation_members for update
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Members can read messages" on public.messages;
create policy "Members can read messages"
  on public.messages for select
  to authenticated
  using (public.is_conversation_member(conversation_id));

drop policy if exists "Members can send messages" on public.messages;
create policy "Members can send messages"
  on public.messages for insert
  to authenticated
  with check (
    public.is_conversation_member(conversation_id)
    and (sender_id = auth.uid() or is_system = true)
  );

drop policy if exists "Members can update messages for reactions or delete" on public.messages;
create policy "Members can update messages for reactions or delete"
  on public.messages for update
  to authenticated
  using (public.is_conversation_member(conversation_id));

-- ----------------------------------------------------------------------------
-- 6. GRANT API PRIVILEGES (required for Supabase publishable keys)
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

drop policy if exists "Members can update conversations" on public.conversations;
create policy "Members can update conversations"
  on public.conversations for update
  to authenticated
  using (created_by = auth.uid() or public.is_conversation_member(id))
  with check (created_by = auth.uid() or public.is_conversation_member(id));

grant select, insert, update on public.profiles to authenticated;

grant select on public.projects to anon;
grant select, insert, update, delete on public.projects to authenticated;

grant select, insert, update, delete on public.project_requests to authenticated;
grant select, insert, delete on public.team_invites to authenticated;
grant select, insert, update on public.conversations to authenticated;
grant select, insert, update on public.conversation_members to authenticated;
grant select, insert, update on public.messages to authenticated;

-- ----------------------------------------------------------------------------
-- 6B. TEAM WORKSPACE (project links + shared task board)
-- ----------------------------------------------------------------------------
alter table public.projects add column if not exists github_url text not null default '';
alter table public.projects add column if not exists figma_url text not null default '';
alter table public.projects add column if not exists demo_url text not null default '';

-- Allow team members (accepted requests) to also update project links/stage if needed
create table if not exists public.project_tasks (
  id text primary key default ('task-' || gen_random_uuid()::text),
  project_id text not null references public.projects(id) on delete cascade,
  title text not null,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  assignee_name text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_tasks_project on public.project_tasks (project_id, created_at asc);

alter table public.project_tasks enable row level security;

drop policy if exists "Team members and owners can view tasks" on public.project_tasks;
create policy "Team members and owners can view tasks"
  on public.project_tasks for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_tasks.project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_requests r
      where r.project_id = project_tasks.project_id and r.user_id = auth.uid() and r.status = 'accepted'
    )
  );

drop policy if exists "Team members and owners can create tasks" on public.project_tasks;
create policy "Team members and owners can create tasks"
  on public.project_tasks for insert
  to authenticated
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_tasks.project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_requests r
      where r.project_id = project_tasks.project_id and r.user_id = auth.uid() and r.status = 'accepted'
    )
  );

drop policy if exists "Team members and owners can update tasks" on public.project_tasks;
create policy "Team members and owners can update tasks"
  on public.project_tasks for update
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_tasks.project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_requests r
      where r.project_id = project_tasks.project_id and r.user_id = auth.uid() and r.status = 'accepted'
    )
  );

drop policy if exists "Team members and owners can delete tasks" on public.project_tasks;
create policy "Team members and owners can delete tasks"
  on public.project_tasks for delete
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_tasks.project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_requests r
      where r.project_id = project_tasks.project_id and r.user_id = auth.uid() and r.status = 'accepted'
    )
  );

grant select, insert, update, delete on public.project_tasks to authenticated;

-- ----------------------------------------------------------------------------
-- 6C. PROFILE SOCIAL LINKS + FRIEND REQUEST ACCEPT/DECLINE POLICY
-- ----------------------------------------------------------------------------
alter table public.profiles add column if not exists linkedin_url text not null default '';
alter table public.profiles add column if not exists portfolio_url text not null default '';
alter table public.profiles add column if not exists year_branch text not null default '';

drop policy if exists "Recipients can respond to friend requests" on public.team_invites;
create policy "Recipients can respond to friend requests"
  on public.team_invites for update
  to authenticated
  using (auth.uid()::text = to_teammate_id);

grant update on public.team_invites to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_tasks'
  ) then
    alter publication supabase_realtime add table public.project_tasks;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 7. ENABLE SUPABASE REALTIME
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_requests'
  ) then
    alter publication supabase_realtime add table public.project_requests;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'projects'
  ) then
    alter publication supabase_realtime add table public.projects;
  end if;
end $$;
