-- ============================================================================
-- CampusBuild — Secure Self-Service Permanent Account Deletion
-- ============================================================================
-- Allows any authenticated user to permanently delete ONLY their own account
-- and associated data — zero service_role key required in the browser.
-- Run ONCE in Supabase Dashboard -> SQL Editor (safe to re-run).
-- ============================================================================

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  -- Remove user-owned content that uses ON DELETE SET NULL
  delete from public.projects where owner_id = v_uid;
  delete from public.hackathons where created_by = v_uid;
  delete from public.conversations where created_by = v_uid;

  -- Deleting from auth.users cascades cleanly to public.profiles and all
  -- related requests, invites, upvotes, comments, posts & memberships.
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
