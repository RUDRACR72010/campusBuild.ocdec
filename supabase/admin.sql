-- ============================================================================
-- CampusBuild — Admin Panel RLS Policies
-- ============================================================================
-- Run this once in Supabase SQL Editor so the admin account can view all
-- platform metrics (users, projects, requests, invites, tasks) and moderate
-- projects securely via RLS (no service_role key needed in the browser).
-- ============================================================================

create or replace function public.is_campus_admin()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt()->>'email', '')) in ('rp010042@gmail.com');
$$;

-- Admin read access on requests, invites, tasks, conversations & messages
drop policy if exists "Admins can view all project requests" on public.project_requests;
create policy "Admins can view all project requests"
  on public.project_requests for select
  to authenticated
  using (public.is_campus_admin());

drop policy if exists "Admins can view all team invites" on public.team_invites;
create policy "Admins can view all team invites"
  on public.team_invites for select
  to authenticated
  using (public.is_campus_admin());

drop policy if exists "Admins can view all project tasks" on public.project_tasks;
create policy "Admins can view all project tasks"
  on public.project_tasks for select
  to authenticated
  using (public.is_campus_admin());

drop policy if exists "Admins can view all conversations" on public.conversations;
create policy "Admins can view all conversations"
  on public.conversations for select
  to authenticated
  using (public.is_campus_admin());

drop policy if exists "Admins can view all messages" on public.messages;
create policy "Admins can view all messages"
  on public.messages for select
  to authenticated
  using (public.is_campus_admin());

-- Admin moderation: delete any project if needed
drop policy if exists "Admins can delete any project" on public.projects;
create policy "Admins can delete any project"
  on public.projects for delete
  to authenticated
  using (public.is_campus_admin());
