/**
 * Admin panel helper for CampusBuild.
 * Uses the authenticated admin user's Supabase session (never embeds service_role keys).
 * Configure allowed admin emails via VITE_ADMIN_EMAILS (comma-separated) or default owner email.
 */
import { isSupabaseConfigured, loadToken } from './supabaseAuth'
import type { ProfileRow } from './supabaseDb'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? ''
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''

const ENV_ADMINS = ((import.meta.env.VITE_ADMIN_EMAILS as string | undefined) ?? '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean)

const DEFAULT_ADMINS = ['rp010042@gmail.com']

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false
  const normalized = email.trim().toLowerCase()
  const allow = ENV_ADMINS.length > 0 ? ENV_ADMINS : DEFAULT_ADMINS
  return allow.includes(normalized)
}

export interface AdminProjectRow {
  id: string
  title: string
  college: string
  owner_name: string
  owner_handle: string
  stage: string
  members_count: number
  max_members: number
  looking_for: string[]
  github_url?: string
  figma_url?: string
  demo_url?: string
  created_at: string
}

export interface AdminJoinRequestRow {
  id: string
  project_id: string
  user_id: string
  note: string
  status: string
  created_at: string
}

export interface AdminInviteRow {
  id: string
  from_user_id: string
  to_teammate_id: string
  to_name: string
  status: string
  created_at: string
}

export interface AdminTaskRow {
  id: string
  project_id: string
  title: string
  status: string
  assignee_name: string
  created_at: string
}

export interface AdminSnapshot {
  profiles: ProfileRow[]
  projects: AdminProjectRow[]
  requests: AdminJoinRequestRow[]
  invites: AdminInviteRow[]
  tasks: AdminTaskRow[]
  conversationsCount: number
  messagesCount: number
  warnings: string[]
}

function getHeaders(): Record<string, string> {
  const token = loadToken()
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
  }
}

async function fetchList<T>(table: string, query: string): Promise<{ data: T[]; warning?: string }> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
      method: 'GET',
      headers: getHeaders(),
    })
    if (!res.ok) {
      return { data: [], warning: `${table}: HTTP ${res.status}` }
    }
    return { data: (await res.json()) as T[] }
  } catch {
    return { data: [], warning: `${table}: network error` }
  }
}

async function fetchCount(table: string): Promise<number> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, {
      method: 'HEAD',
      headers: { ...getHeaders(), Prefer: 'count=exact' },
    })
    const range = res.headers.get('content-range') || ''
    const total = Number(range.split('/')[1])
    return Number.isFinite(total) ? total : 0
  } catch {
    return 0
  }
}

export async function adminFetchSnapshot(): Promise<AdminSnapshot> {
  if (!isSupabaseConfigured() || !loadToken()) {
    return {
      profiles: [],
      projects: [],
      requests: [],
      invites: [],
      tasks: [],
      conversationsCount: 0,
      messagesCount: 0,
      warnings: ['Sign in with Supabase to load live admin analytics.'],
    }
  }

  const [profilesRes, projectsRes, requestsRes, invitesRes, tasksRes, conversationsCount, messagesCount] =
    await Promise.all([
      fetchList<ProfileRow>('profiles', 'select=*&order=updated_at.desc'),
      fetchList<AdminProjectRow>('projects', 'select=*&order=created_at.desc'),
      fetchList<AdminJoinRequestRow>('project_requests', 'select=*&order=created_at.desc'),
      fetchList<AdminInviteRow>('team_invites', 'select=*&order=created_at.desc'),
      fetchList<AdminTaskRow>('project_tasks', 'select=*&order=created_at.desc'),
      fetchCount('conversations'),
      fetchCount('messages'),
    ])

  const warnings = [
    profilesRes.warning,
    projectsRes.warning,
    requestsRes.warning,
    invitesRes.warning,
    tasksRes.warning,
  ].filter(Boolean) as string[]

  return {
    profiles: profilesRes.data,
    projects: projectsRes.data,
    requests: requestsRes.data,
    invites: invitesRes.data,
    tasks: tasksRes.data,
    conversationsCount,
    messagesCount,
    warnings,
  }
}

export async function adminDeleteProject(projectId: string): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured() || !loadToken()) return { ok: false, error: 'Not authenticated' }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/projects?id=eq.${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
      headers: { ...getHeaders(), Prefer: 'return=minimal' },
    })
    if (!res.ok) return { ok: false, error: `HTTP ${res.status} (run supabase/admin.sql to allow admin delete)` }
    return { ok: true }
  } catch {
    return { ok: false, error: 'Network error' }
  }
}
