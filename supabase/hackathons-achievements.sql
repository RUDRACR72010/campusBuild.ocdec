-- ============================================================================
-- CampusBuild — Hackathons & Team-Up Registrations (8/8 Ecosystem)
-- ============================================================================
-- Run once in Supabase SQL Editor (safe to re-run).
-- Achievements are computed dynamically from real projects, connections,
-- cross-college network, and hackathon participation (zero fake data).
-- ============================================================================

create table if not exists public.hackathons (
  id text primary key default ('hack-' || gen_random_uuid()::text),
  created_by uuid references auth.users(id) on delete set null,
  title text not null,
  organizer text not null default 'Student Community',
  mode text not null default 'Online' check (mode in ('Online', 'In-Person', 'Hybrid')),
  location text not null default 'Remote',
  prize_pool text not null default '',
  deadline text not null default 'Open',
  max_team_size int not null default 4 check (max_team_size between 1 and 10),
  description text not null default '',
  register_url text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.hackathon_registrations (
  hackathon_id text not null references public.hackathons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'looking_for_team' check (status in ('interested', 'looking_for_team', 'registered')),
  created_at timestamptz not null default now(),
  primary key (hackathon_id, user_id)
);

create index if not exists idx_hackathons_created_at on public.hackathons (created_at desc);
create index if not exists idx_hack_regs_user on public.hackathon_registrations (user_id);

alter table public.hackathons enable row level security;
alter table public.hackathon_registrations enable row level security;

drop policy if exists "Hackathons are viewable by authenticated users" on public.hackathons;
create policy "Hackathons are viewable by authenticated users"
  on public.hackathons for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can post hackathons" on public.hackathons;
create policy "Authenticated users can post hackathons"
  on public.hackathons for insert
  to authenticated
  with check (auth.uid() = created_by);

drop policy if exists "Creators can delete own hackathons" on public.hackathons;
create policy "Creators can delete own hackathons"
  on public.hackathons for delete
  to authenticated
  using (auth.uid() = created_by);

drop policy if exists "Authenticated users can view hackathon registrations" on public.hackathon_registrations;
create policy "Authenticated users can view hackathon registrations"
  on public.hackathon_registrations for select
  to authenticated
  using (true);

drop policy if exists "Users can manage own hackathon registration" on public.hackathon_registrations;
create policy "Users can manage own hackathon registration"
  on public.hackathon_registrations for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own hackathon registration" on public.hackathon_registrations;
create policy "Users can update own hackathon registration"
  on public.hackathon_registrations for update
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own hackathon registration" on public.hackathon_registrations;
create policy "Users can delete own hackathon registration"
  on public.hackathon_registrations for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, delete on public.hackathons to authenticated;
grant select, insert, update, delete on public.hackathon_registrations to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'hackathons'
  ) then
    alter publication supabase_realtime add table public.hackathons;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'hackathon_registrations'
  ) then
    alter publication supabase_realtime add table public.hackathon_registrations;
  end if;
end $$;
