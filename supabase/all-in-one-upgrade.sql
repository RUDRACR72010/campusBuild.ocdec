-- ============================================================================
-- CampusBuild — All-in-One Ecosystem Upgrade (QWAD + UniSync Parity)
--   1. Member Role Tag on profiles (Student / Senior / Alumni / Mentor)
--   2. Community Forum (community_posts + community_post_upvotes)
--   3. Combined safe migration (re-runnable with IF NOT EXISTS)
-- ============================================================================

-- 1. Profile member role tag
alter table public.profiles
  add column if not exists member_role text not null default 'Student'
  check (member_role in ('Student', 'Senior', 'Alumni', 'Mentor'));

-- 2. Opportunity type on hackathons table (Hackathon / Internship / Workshop / Research)
alter table public.hackathons
  add column if not exists kind text not null default 'Hackathon'
  check (kind in ('Hackathon', 'Internship', 'Workshop', 'Research'));

-- 3. Community Forum posts
create table if not exists public.community_posts (
  id text primary key default ('post-' || gen_random_uuid()::text),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  author_college text not null default '',
  author_role text not null default 'Student',
  author_avatar text,
  topic text not null default 'General' check (topic in ('General', 'Doubt', 'Resource', 'Showcase', 'Hackathon', 'Career')),
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_community_posts_created on public.community_posts (created_at desc);

alter table public.community_posts enable row level security;

drop policy if exists "Community posts viewable by authenticated" on public.community_posts;
create policy "Community posts viewable by authenticated"
  on public.community_posts for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can create community posts" on public.community_posts;
create policy "Authenticated users can create community posts"
  on public.community_posts for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Authors can delete own community posts" on public.community_posts;
create policy "Authors can delete own community posts"
  on public.community_posts for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, delete on public.community_posts to authenticated;

-- 4. Community Forum upvotes
create table if not exists public.community_post_upvotes (
  post_id text not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

alter table public.community_post_upvotes enable row level security;

drop policy if exists "Community upvotes viewable by authenticated" on public.community_post_upvotes;
create policy "Community upvotes viewable by authenticated"
  on public.community_post_upvotes for select
  to authenticated
  using (true);

drop policy if exists "Users can upvote community posts" on public.community_post_upvotes;
create policy "Users can upvote community posts"
  on public.community_post_upvotes for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove own community upvote" on public.community_post_upvotes;
create policy "Users can remove own community upvote"
  on public.community_post_upvotes for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, delete on public.community_post_upvotes to authenticated;

-- 5. Enable Realtime
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'community_posts') then
    alter publication supabase_realtime add table public.community_posts;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'community_post_upvotes') then
    alter publication supabase_realtime add table public.community_post_upvotes;
  end if;
end $$;
