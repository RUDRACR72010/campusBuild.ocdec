/**
 * Real-world Supabase data layer for CampusBuild.
 * Handles:
 *  - Real student profiles directory
 *  - Real projects & join request workflow (send / withdraw / accept / decline)
 *  - Real team invites
 *  - Real conversations, group chats, DMs, and persisted messages
 */
import type { ChatGroup, ChatMember, ChatMessage, CommunityPostItem, HackathonItem, ProjectCommentItem, ProjectItem, ProjectMilestoneItem, ProjectTaskItem, TeammateItem, TeamSlot } from '../dashboard/data'
import { isSupabaseConfigured, loadToken, supabaseFetchUser } from './supabaseAuth'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? ''
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''

export interface ProfileRow {
  id: string
  email?: string | null
  name: string
  username?: string | null
  college: string
  skills: string[]
  bio: string
  github_url: string
  linkedin_url?: string | null
  portfolio_url?: string | null
  year_branch?: string | null
  avatar_url?: string | null
  availability?: string | null
  visibility?: 'public' | 'college_only' | null
  member_role?: 'Student' | 'Senior' | 'Alumni' | 'Mentor' | null
}

export interface FriendRequestItem {
  id: string
  fromUserId: string
  toTeammateId: string
  status: 'pending' | 'accepted' | 'declined'
  name: string
  college: string
  handle: string
  avatar: string | null
  skills: string[]
}

export interface IncomingJoinRequest {
  id: string
  projectId: string
  userId: string
  note: string
  status: 'pending' | 'accepted' | 'declined'
  createdAt: string
  applicantName: string
  applicantCollege: string
  applicantHandle: string
  applicantAvatar: string | null
  applicantSkills: string[]
}

interface ProjectRow {
  id: string
  owner_id?: string | null
  title: string
  summary: string
  description: string
  image?: string | null
  college: string
  owner_name: string
  owner_handle: string
  owner_avatar?: string | null
  owner_skills?: string[] | null
  looking_for?: string[] | null
  team_slots?: TeamSlot[] | null
  members_count: number
  max_members: number
  stage: 'Idea' | 'Building' | 'Prototype'
  timeline: string
  github_url?: string | null
  figma_url?: string | null
  demo_url?: string | null
  category?: 'Project' | 'Hackathon' | 'Startup' | 'Research' | null
  visibility?: 'public' | 'college_only' | null
  member_role?: 'Student' | 'Senior' | 'Alumni' | 'Mentor' | null
}

export interface MessageRow {
  id: string
  conversation_id: string
  sender_id: string | null
  sender_name: string
  sender_college: string
  sender_avatar: string | null
  text: string
  reply_to_id: string | null
  reply_to_sender: string | null
  reply_to_text: string | null
  reactions: Record<string, string[]> | null
  deleted: boolean
  is_system: boolean
  created_at: string
}

interface ConversationRow {
  id: string
  project_id: string | null
  name: string
  subtitle: string
  description: string
  avatar: string | null
  is_direct: boolean
  created_at: string
}

interface ConversationMemberRow {
  conversation_id: string
  user_id: string
  role: string
  is_admin: boolean
}

function getHeaders(accessToken?: string | null, prefer?: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
  }
  const token = accessToken ?? loadToken()
  if (token) headers.Authorization = `Bearer ${token}`
  else headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`
  if (prefer) headers.Prefer = prefer
  return headers
}

const formatMsgTime = (iso: string) => {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return 'Now'
  }
}

const formatCollegeClean = (raw?: string | null) => {
  const clean = (raw || '').trim().replace(/\s+/g, ' ')
  if (!clean) return 'College not set'
  const low = clean.toLowerCase()
  const acronyms = new Set(['iit', 'nit', 'iiit', 'bits', 'dtu', 'vit', 'srm', 'aktu', 'lpcps', 'bhu', 'du', 'jnu', 'nsut', 'amity', 'cu', 'lpu'])
  if (acronyms.has(low)) return low.toUpperCase()
  return clean
}

export function rowToChatMessage(row: MessageRow, currentUserId: string | null): ChatMessage {
  return {
    id: row.id,
    senderName: row.sender_name,
    senderCollege: row.sender_college,
    senderAvatar: row.sender_avatar,
    text: row.deleted ? 'This message was deleted' : row.text,
    time: formatMsgTime(row.created_at),
    createdAt: row.created_at,
    isMe: Boolean(currentUserId && row.sender_id === currentUserId),
    read: true,
    deleted: row.deleted,
    system: row.is_system,
    reactions: row.reactions && Object.keys(row.reactions).length > 0 ? row.reactions : undefined,
    replyTo: row.reply_to_id
      ? { id: row.reply_to_id, senderName: row.reply_to_sender || 'Student', text: row.reply_to_text || '' }
      : undefined,
  }
}

/** Returns the current authenticated Supabase user id, or null if not signed in / offline. */
export async function dbGetCurrentUserId(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null
  const token = loadToken()
  if (!token) return null
  try {
    const user = await supabaseFetchUser(token)
    return user?.id ?? null
  } catch {
    return null
  }
}

function rowToProject(row: ProjectRow, currentUserId: string | null, fallbackCover: string): ProjectItem {
  const safeImage =
    row.image &&
    (row.image.startsWith('http://') || row.image.startsWith('https://') || row.image.startsWith('data:image/'))
      ? row.image
      : fallbackCover
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    description: row.description,
    image: safeImage,
    college: row.college,
    ownerName: row.owner_name,
    ownerHandle: row.owner_handle,
    ownerAvatar: row.owner_avatar ?? null,
    ownerSkills: Array.isArray(row.owner_skills) ? row.owner_skills : [],
    lookingFor: Array.isArray(row.looking_for) ? row.looking_for : [],
    teamSlots: Array.isArray(row.team_slots) && row.team_slots.length > 0 ? row.team_slots : undefined,
    membersCount: row.members_count ?? 1,
    maxMembers: row.max_members ?? 4,
    stage: row.stage ?? 'Idea',
    timeline: row.timeline ?? '4–6 weeks',
    isMine: Boolean(currentUserId && row.owner_id === currentUserId),
    githubUrl: row.github_url ?? '',
    figmaUrl: row.figma_url ?? '',
    demoUrl: row.demo_url ?? '',
    category: row.category ?? 'Project',
    visibility: row.visibility ?? 'public',
  }
}

/** Fetches ALL real student profiles from Supabase (excluding current user). */
export async function dbFetchDirectoryProfiles(excludeUserId?: string | null): Promise<TeammateItem[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const filter = excludeUserId ? `&id=neq.${encodeURIComponent(excludeUserId)}` : ''
    const cols = 'id,name,username,college,skills,bio,github_url,linkedin_url,portfolio_url,year_branch,avatar_url,availability,visibility,member_role'
    const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles?select=${cols}&order=updated_at.desc${filter}`, {
      method: 'GET',
      headers: getHeaders(),
    })
    if (!res.ok) return null
    const rows = (await res.json()) as ProfileRow[]
    return rows.map((p) => ({
      id: p.id,
      name: p.name || 'Student',
      handle: p.username || 'student',
      college: p.college || 'Your College',
      year: p.year_branch || 'Student Builder',
      avatar: p.avatar_url || '',
      skills: Array.isArray(p.skills) && p.skills.length > 0 ? p.skills : ['Frontend'],
      bio: p.bio || 'Open to collaborating on real student projects.',
      projects: 0,
      availability:
        p.availability === 'Weekends only' || p.availability === 'Busy right now'
          ? p.availability
          : 'Open to team up',
      githubUrl: p.github_url || '',
      linkedinUrl: p.linkedin_url || '',
      portfolioUrl: p.portfolio_url || '',
      visibility: p.visibility === 'college_only' ? 'college_only' : 'public',
      memberRole:
        p.member_role === 'Senior' || p.member_role === 'Alumni' || p.member_role === 'Mentor'
          ? p.member_role
          : 'Student',
    }))
  } catch {
    return null
  }
}

function deterministicCoverIndex(id: string, len: number): number {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  return len > 0 ? hash % len : 0
}

/** Fetches projects ordered newest-first from Supabase. Returns null if unavailable (e.g. table missing). */
export async function dbFetchProjects(
  currentUserId: string | null,
  fallbackCovers: string[],
): Promise<ProjectItem[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/projects?select=*&order=created_at.desc`, {
      method: 'GET',
      headers: getHeaders(),
    })
    if (!res.ok) return null
    const rows = (await res.json()) as ProjectRow[]
    return rows.map((row) =>
      rowToProject(row, currentUserId, fallbackCovers[deterministicCoverIndex(row.id, fallbackCovers.length)]!),
    )
  } catch {
    return null
  }
}

/** Inserts a new project owned by the current user. */
export async function dbCreateProject(project: ProjectItem, ownerId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/projects`, {
      method: 'POST',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({
        id: project.id,
        owner_id: ownerId,
        title: project.title,
        summary: project.summary,
        description: project.description,
        image: project.image,
        college: project.college,
        owner_name: project.ownerName,
        owner_handle: project.ownerHandle,
        owner_avatar: project.ownerAvatar,
        owner_skills: project.ownerSkills,
        looking_for: project.lookingFor,
        team_slots: project.teamSlots ?? [],
        members_count: project.membersCount,
        max_members: project.maxMembers,
        stage: project.stage,
        timeline: project.timeline,
        category: project.category ?? 'Project',
        visibility: project.visibility ?? 'public',
      }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function dbUpdateProjectMembersCount(projectId: string, count: number): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/projects?id=eq.${encodeURIComponent(projectId)}`, {
      method: 'PATCH',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({ members_count: count }),
    })
    return res.ok
  } catch {
    return false
  }
}

/** Fetches IDs and statuses of projects the user has requested to join. */
export async function dbFetchMyRequests(
  userId: string,
): Promise<{ projectId: string; status: 'pending' | 'accepted' | 'declined' }[] | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/project_requests?user_id=eq.${encodeURIComponent(userId)}&select=project_id,status`,
      { method: 'GET', headers: getHeaders() },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as { project_id: string; status: 'pending' | 'accepted' | 'declined' }[]
    return rows.map((r) => ({ projectId: r.project_id, status: r.status }))
  } catch {
    return null
  }
}

/** Fetches IDs of projects the user has already requested to join. */
export async function dbFetchRequestedProjectIds(userId: string): Promise<string[] | null> {
  const rows = await dbFetchMyRequests(userId)
  return rows ? rows.map((r) => r.projectId) : null
}

/** Fetches incoming join requests for the current user's projects, enriched with applicant profiles. */
export async function dbFetchIncomingRequests(myProjectIds: string[]): Promise<IncomingJoinRequest[] | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  if (myProjectIds.length === 0) return []
  try {
    const inList = myProjectIds.map((id) => encodeURIComponent(id)).join(',')
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/project_requests?project_id=in.(${inList})&order=created_at.desc`,
      { method: 'GET', headers: getHeaders() },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as {
      id: string
      project_id: string
      user_id: string
      note: string
      status: 'pending' | 'accepted' | 'declined'
      created_at: string
    }[]
    if (rows.length === 0) return []

    const userIds = Array.from(new Set(rows.map((r) => r.user_id)))
    const pRes = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=in.(${userIds.map((id) => encodeURIComponent(id)).join(',')})&select=*`,
      { method: 'GET', headers: getHeaders() },
    )
    const profiles = pRes.ok ? ((await pRes.json()) as ProfileRow[]) : []
    const byId = new Map(profiles.map((p) => [p.id, p]))

    return rows.map((r) => {
      const p = byId.get(r.user_id)
      return {
        id: r.id,
        projectId: r.project_id,
        userId: r.user_id,
        note: r.note || '',
        status: r.status,
        createdAt: r.created_at,
        applicantName: p?.name || 'Student',
        applicantCollege: p?.college || 'College Student',
        applicantHandle: p?.username || 'student',
        applicantAvatar: p?.avatar_url ?? null,
        applicantSkills: Array.isArray(p?.skills) ? p.skills : [],
      }
    })
  } catch {
    return null
  }
}

export async function dbRespondToRequest(
  requestId: string,
  status: 'accepted' | 'declined',
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_requests?id=eq.${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({ status }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function dbRequestJoinProject(
  projectId: string,
  userId: string,
  note: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured() || !loadToken()) return { ok: false, error: 'Please sign in first.' }
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/project_requests?on_conflict=project_id,user_id`,
      {
        method: 'POST',
        headers: getHeaders(undefined, 'return=minimal,resolution=merge-duplicates'),
        body: JSON.stringify({
          project_id: projectId,
          user_id: userId,
          note,
          status: 'pending',
        }),
      },
    )
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      return { ok: false, error: text || `HTTP ${res.status}` }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

export async function dbWithdrawJoinRequest(projectId: string, userId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/project_requests?project_id=eq.${encodeURIComponent(projectId)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE', headers: getHeaders(undefined, 'return=minimal') },
    )
    return res.ok
  } catch {
    return false
  }
}

/** Fetches teammate IDs already invited by the current user. */
export async function dbFetchInvitedIds(userId: string): Promise<string[] | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/team_invites?from_user_id=eq.${encodeURIComponent(userId)}&select=to_teammate_id`,
      { method: 'GET', headers: getHeaders() },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as { to_teammate_id: string }[]
    return rows.map((r) => r.to_teammate_id)
  } catch {
    return null
  }
}

export async function dbSendTeamInvite(fromUserId: string, toTeammateId: string, toName: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/team_invites`, {
      method: 'POST',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({ from_user_id: fromUserId, to_teammate_id: toTeammateId, to_name: toName }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function dbRemoveTeamInvite(fromUserId: string, toTeammateId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/team_invites?from_user_id=eq.${encodeURIComponent(fromUserId)}&to_teammate_id=eq.${encodeURIComponent(toTeammateId)}`,
      { method: 'DELETE', headers: getHeaders(undefined, 'return=minimal') },
    )
    return res.ok
  } catch {
    return false
  }
}

/** Fetches incoming friend requests and accepted friend IDs from team_invites. */
export async function dbFetchFriendData(userId: string): Promise<{
  incoming: FriendRequestItem[]
  sentPendingIds: string[]
  friendIds: string[]
} | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/team_invites?or=(from_user_id.eq.${encodeURIComponent(userId)},to_teammate_id.eq.${encodeURIComponent(userId)})&order=created_at.desc`,
      { method: 'GET', headers: getHeaders() },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as {
      id: string
      from_user_id: string
      to_teammate_id: string
      to_name: string
      status: 'pending' | 'accepted' | 'declined'
    }[]

    const otherIds = Array.from(
      new Set(rows.map((r) => (r.from_user_id === userId ? r.to_teammate_id : r.from_user_id))),
    ).filter((id) => /^[0-9a-f-]{36}$/i.test(id))

    const profileMap = new Map<string, ProfileRow>()
    if (otherIds.length > 0) {
      const pRes = await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?id=in.(${otherIds.map((id) => encodeURIComponent(id)).join(',')})&select=*`,
        { method: 'GET', headers: getHeaders() },
      )
      if (pRes.ok) {
        const profiles = (await pRes.json()) as ProfileRow[]
        for (const p of profiles) profileMap.set(p.id, p)
      }
    }

    const incoming: FriendRequestItem[] = []
    const sentPendingIds: string[] = []
    const friendIds: string[] = []

    for (const r of rows) {
      if (r.status === 'accepted') {
        const friendId = r.from_user_id === userId ? r.to_teammate_id : r.from_user_id
        if (!friendIds.includes(friendId)) friendIds.push(friendId)
      } else if (r.status === 'pending') {
        if (r.from_user_id === userId) {
          sentPendingIds.push(r.to_teammate_id)
        } else if (r.to_teammate_id === userId) {
          const p = profileMap.get(r.from_user_id)
          incoming.push({
            id: r.id,
            fromUserId: r.from_user_id,
            toTeammateId: r.to_teammate_id,
            status: r.status,
            name: p?.name || 'Student',
            college: p?.college || 'College Student',
            handle: p?.username || 'student',
            avatar: p?.avatar_url ?? null,
            skills: Array.isArray(p?.skills) ? p.skills : [],
          })
        }
      }
    }

    return { incoming, sentPendingIds, friendIds }
  } catch {
    return null
  }
}

export async function dbRespondToFriendRequest(
  inviteId: string,
  status: 'accepted' | 'declined',
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/team_invites?id=eq.${encodeURIComponent(inviteId)}`, {
      method: 'PATCH',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({ status }),
    })
    return res.ok
  } catch {
    return false
  }
}

/** Fetches the current user's profile row from public.profiles. */
export async function dbFetchProfile(userId: string): Promise<ProfileRow | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=*&limit=1`,
      { method: 'GET', headers: getHeaders() },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as ProfileRow[]
    return rows[0] ?? null
  } catch {
    return null
  }
}

/** Inserts or updates the current user's profile row in public.profiles. */
export async function dbUpsertProfile(profile: ProfileRow): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles?on_conflict=id`, {
      method: 'POST',
      headers: getHeaders(undefined, 'resolution=merge-duplicates,return=minimal'),
      body: JSON.stringify({
        ...profile,
        updated_at: new Date().toISOString(),
      }),
    })
    return res.ok
  } catch {
    return false
  }
}

/** Fetches real conversations, members, and messages for the signed-in user. */
export async function dbFetchConversations(
  currentUserId: string,
  fallbackCovers: string[],
): Promise<ChatGroup[] | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const convRes = await fetch(`${SUPABASE_URL}/rest/v1/conversations?select=*&order=created_at.desc`, {
      method: 'GET',
      headers: getHeaders(),
    })
    if (!convRes.ok) return null
    const convs = (await convRes.json()) as ConversationRow[]
    if (convs.length === 0) return []

    const convIds = convs.map((c) => encodeURIComponent(c.id)).join(',')
    const [memRes, msgRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/conversation_members?conversation_id=in.(${convIds})&select=*`, {
        method: 'GET',
        headers: getHeaders(),
      }),
      fetch(
        `${SUPABASE_URL}/rest/v1/messages?conversation_id=in.(${convIds})&order=created_at.asc`,
        { method: 'GET', headers: getHeaders() },
      ),
    ])

    const memRows = memRes.ok ? ((await memRes.json()) as ConversationMemberRow[]) : []
    const msgRows = msgRes.ok ? ((await msgRes.json()) as MessageRow[]) : []

    const userIds = Array.from(new Set(memRows.map((m) => m.user_id)))
    let profilesById = new Map<string, ProfileRow>()
    if (userIds.length > 0) {
      const pRes = await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?id=in.(${userIds.map((id) => encodeURIComponent(id)).join(',')})&select=*`,
        { method: 'GET', headers: getHeaders() },
      )
      if (pRes.ok) {
        const profiles = (await pRes.json()) as ProfileRow[]
        profilesById = new Map(profiles.map((p) => [p.id, p]))
      }
    }

    return convs.map((c, idx) => {
      const members: ChatMember[] = memRows
        .filter((m) => m.conversation_id === c.id)
        .map((m) => {
          const p = profilesById.get(m.user_id)
          return {
            id: m.user_id,
            name: p?.name || 'Student',
            college: p?.college || 'College',
            role: m.role || 'Member',
            avatar: p?.avatar_url ?? null,
            online: true,
            isAdmin: m.is_admin,
          }
        })
      const messages = msgRows
        .filter((m) => m.conversation_id === c.id)
        .map((m) => rowToChatMessage(m, currentUserId))

      const other = c.is_direct ? members.find((m) => m.id !== currentUserId) : null
      return {
        id: c.id,
        name: other ? other.name : c.name,
        subtitle: other ? `${formatCollegeClean(other.college)} · Direct Message` : c.subtitle || `${members.length} members`,
        description: c.description || undefined,
        avatar: other?.avatar || c.avatar || fallbackCovers[idx % fallbackCovers.length]!,
        unread: 0,
        isDirect: c.is_direct,
        members,
        messages,
      }
    })
  } catch {
    return null
  }
}

/** Creates a real conversation in Supabase and adds initial members. */
export async function dbCreateConversation(params: {
  id: string
  projectId?: string | null
  name: string
  subtitle: string
  description?: string
  avatar?: string | null
  isDirect?: boolean
  createdBy: string
  memberIds: { userId: string; role: string; isAdmin?: boolean }[]
}): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    // 1. Ensure conversation row exists (ignore duplicate if already created)
    const convRes = await fetch(`${SUPABASE_URL}/rest/v1/conversations?on_conflict=id`, {
      method: 'POST',
      headers: getHeaders(undefined, 'resolution=ignore-duplicates,return=minimal'),
      body: JSON.stringify({
        id: params.id,
        project_id: params.projectId ?? null,
        name: params.name,
        subtitle: params.subtitle,
        description: params.description ?? '',
        avatar: params.avatar ?? null,
        is_direct: Boolean(params.isDirect),
        created_by: params.createdBy,
      }),
    })
    if (!convRes.ok) {
      // If SELECT policy already shows it exists, continue adding members
      const checkRes = await fetch(
        `${SUPABASE_URL}/rest/v1/conversations?id=eq.${encodeURIComponent(params.id)}&select=id&limit=1`,
        { method: 'GET', headers: getHeaders() },
      )
      const existing = checkRes.ok ? ((await checkRes.json()) as { id: string }[]) : []
      if (existing.length === 0) return false
    }

    // 2. Insert current user FIRST so is_conversation_member() is true for subsequent member inserts
    const selfMember = params.memberIds.find((m) => m.userId === params.createdBy)
    if (selfMember) {
      await fetch(`${SUPABASE_URL}/rest/v1/conversation_members?on_conflict=conversation_id,user_id`, {
        method: 'POST',
        headers: getHeaders(undefined, 'resolution=ignore-duplicates,return=minimal'),
        body: JSON.stringify({
          conversation_id: params.id,
          user_id: selfMember.userId,
          role: selfMember.role,
          is_admin: Boolean(selfMember.isAdmin),
        }),
      })
    }

    // 3. Insert remaining members individually so one failure never rolls back the creator
    for (const m of params.memberIds) {
      if (m.userId === params.createdBy) continue
      await fetch(`${SUPABASE_URL}/rest/v1/conversation_members?on_conflict=conversation_id,user_id`, {
        method: 'POST',
        headers: getHeaders(undefined, 'resolution=ignore-duplicates,return=minimal'),
        body: JSON.stringify({
          conversation_id: params.id,
          user_id: m.userId,
          role: m.role,
          is_admin: Boolean(m.isAdmin),
        }),
      })
    }
    return true
  } catch {
    return false
  }
}

// ----------------------------------------------------------------------------
// Hackathons & Team-Up Registrations
// ----------------------------------------------------------------------------

export async function dbFetchHackathons(
  currentUserId: string | null,
): Promise<{ items: HackathonItem[]; registeredIds: string[]; counts: Record<string, number> } | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const [hRes, rRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/hackathons?select=*&order=created_at.desc`, {
        method: 'GET',
        headers: getHeaders(),
      }),
      fetch(`${SUPABASE_URL}/rest/v1/hackathon_registrations?select=hackathon_id,user_id`, {
        method: 'GET',
        headers: getHeaders(),
      }),
    ])
    if (!hRes.ok) return null
    const hRows = (await hRes.json()) as {
      id: string
      created_by: string | null
      title: string
      organizer: string
      mode: 'Online' | 'In-Person' | 'Hybrid'
      location: string
      prize_pool: string
      deadline: string
      max_team_size: number
      description: string
      register_url: string
      created_at: string
    }[]
    const registeredIds: string[] = []
    const counts: Record<string, number> = {}
    if (rRes.ok) {
      const rRows = (await rRes.json()) as { hackathon_id: string; user_id: string }[]
      for (const r of rRows) {
        counts[r.hackathon_id] = (counts[r.hackathon_id] ?? 0) + 1
        if (currentUserId && r.user_id === currentUserId) {
          registeredIds.push(r.hackathon_id)
        }
      }
    }
    return {
      items: hRows.map((h) => ({
        id: h.id,
        title: h.title,
        organizer: h.organizer || 'Student Community',
        mode: h.mode || 'Online',
        location: h.location || 'Remote',
        prizePool: h.prize_pool || '',
        deadline: h.deadline || 'Open',
        maxTeamSize: h.max_team_size || 4,
        description: h.description || '',
        registerUrl: h.register_url || '',
        createdAt: h.created_at,
        isMine: Boolean(currentUserId && h.created_by === currentUserId),
      })),
      registeredIds,
      counts,
    }
  } catch {
    return null
  }
}

export async function dbCreateHackathon(
  item: Omit<HackathonItem, 'id' | 'createdAt' | 'isMine'>,
  userId: string,
): Promise<{ id?: string; ok: boolean; error?: string }> {
  if (!isSupabaseConfigured() || !loadToken()) return { ok: false, error: 'Not signed in' }
  const id = `hack-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/hackathons`, {
      method: 'POST',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({
        id,
        created_by: userId,
        title: item.title,
        organizer: item.organizer,
        mode: item.mode,
        location: item.location,
        prize_pool: item.prizePool,
        deadline: item.deadline,
        max_team_size: item.maxTeamSize,
        description: item.description,
        register_url: item.registerUrl,
      }),
    })
    if (!res.ok) {
      const msg = await res.text().catch(() => `HTTP ${res.status}`)
      return { ok: false, error: msg || `HTTP ${res.status}` }
    }
    return { ok: true, id }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

export async function dbToggleHackathonRegistration(
  hackathonId: string,
  userId: string,
  register: boolean,
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured() || !loadToken()) return { ok: false, error: 'Please sign in first.' }
  try {
    if (register) {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/hackathon_registrations?on_conflict=hackathon_id,user_id`,
        {
          method: 'POST',
          headers: getHeaders(undefined, 'return=minimal,resolution=merge-duplicates'),
          body: JSON.stringify({
            hackathon_id: hackathonId,
            user_id: userId,
            status: 'looking_for_team',
          }),
        },
      )
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        return { ok: false, error: text || `HTTP ${res.status}` }
      }
      return { ok: true }
    }
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/hackathon_registrations?hackathon_id=eq.${encodeURIComponent(hackathonId)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE', headers: getHeaders(undefined, 'return=minimal') },
    )
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      return { ok: false, error: text || `HTTP ${res.status}` }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

export async function dbAddMemberToConversation(
  conversationId: string,
  userId: string,
  role = 'Member',
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/conversation_members?on_conflict=conversation_id,user_id`, {
      method: 'POST',
      headers: getHeaders(undefined, 'resolution=ignore-duplicates,return=minimal'),
      body: JSON.stringify({
        conversation_id: conversationId,
        user_id: userId,
        role,
        is_admin: false,
      }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function dbSetConversationMemberAdmin(
  conversationId: string,
  userId: string,
  isAdmin: boolean,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(conversationId)}&user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        headers: getHeaders(undefined, 'return=minimal'),
        body: JSON.stringify({ is_admin: isAdmin, role: isAdmin ? 'Admin' : 'Member' }),
      },
    )
    return res.ok
  } catch {
    return false
  }
}

export async function dbRemoveConversationMember(
  conversationId: string,
  userId: string,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(conversationId)}&user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: 'DELETE',
        headers: getHeaders(undefined, 'return=minimal'),
      },
    )
    return res.ok
  } catch {
    return false
  }
}

export async function dbUpdateConversationAvatar(
  conversationId: string,
  avatar: string,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/conversations?id=eq.${encodeURIComponent(conversationId)}`,
      {
        method: 'PATCH',
        headers: getHeaders(undefined, 'return=minimal'),
        body: JSON.stringify({ avatar }),
      },
    )
    return res.ok
  } catch {
    return false
  }
}

export async function dbSendMessage(
  conversationId: string,
  msg: ChatMessage,
  senderId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured() || !loadToken()) return { ok: false, error: 'Not signed in' }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/messages`, {
      method: 'POST',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({
        id: msg.id,
        conversation_id: conversationId,
        sender_id: senderId,
        sender_name: msg.senderName,
        sender_college: msg.senderCollege,
        sender_avatar: msg.senderAvatar,
        text: msg.text,
        reply_to_id: msg.replyTo?.id ?? null,
        reply_to_sender: msg.replyTo?.senderName ?? null,
        reply_to_text: msg.replyTo?.text ?? null,
        reactions: msg.reactions ?? {},
        deleted: Boolean(msg.deleted),
        is_system: Boolean(msg.system),
      }),
    })
    if (!res.ok) {
      const errText = await res.text().catch(() => `HTTP ${res.status}`)
      return { ok: false, error: errText || `HTTP ${res.status}` }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

export async function dbUpdateMessage(
  messageId: string,
  patch: { reactions?: Record<string, string[]>; deleted?: boolean; text?: string },
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/messages?id=eq.${encodeURIComponent(messageId)}`, {
      method: 'PATCH',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify(patch),
    })
    return res.ok
  } catch {
    return false
  }
}

/** Updates project workspace links or milestone stage (owner). */
export async function dbUpdateProjectWorkspace(
  projectId: string,
  patch: {
    github_url?: string
    figma_url?: string
    demo_url?: string
    stage?: 'Idea' | 'Building' | 'Prototype'
  },
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/projects?id=eq.${encodeURIComponent(projectId)}`, {
      method: 'PATCH',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify(patch),
    })
    return res.ok
  } catch {
    return false
  }
}

/** Fetches shared tasks for a project workspace. Returns null if table doesn't exist yet. */
export async function dbFetchProjectTasks(projectId: string): Promise<ProjectTaskItem[] | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/project_tasks?project_id=eq.${encodeURIComponent(projectId)}&order=created_at.asc`,
      { method: 'GET', headers: getHeaders() },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as {
      id: string
      project_id: string
      title: string
      status: 'todo' | 'in_progress' | 'done'
      assignee_name: string
      created_at: string
    }[]
    return rows.map((r) => ({
      id: r.id,
      projectId: r.project_id,
      title: r.title,
      status: r.status,
      assigneeName: r.assignee_name || '',
      createdAt: r.created_at,
    }))
  } catch {
    return null
  }
}

export async function dbCreateProjectTask(
  task: ProjectTaskItem,
  createdBy: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured() || !loadToken()) return { ok: false, error: 'Not signed in to Supabase' }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_tasks`, {
      method: 'POST',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({
        id: task.id,
        project_id: task.projectId,
        title: task.title,
        status: task.status,
        assignee_name: task.assigneeName,
        created_by: createdBy,
      }),
    })
    if (!res.ok) {
      const msg = await res.text().catch(() => `HTTP ${res.status}`)
      return { ok: false, error: msg || `HTTP ${res.status}` }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

export async function dbUpdateProjectTaskStatus(
  taskId: string,
  status: 'todo' | 'in_progress' | 'done',
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_tasks?id=eq.${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({ status }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function dbDeleteProjectTask(taskId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_tasks?id=eq.${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
      headers: getHeaders(undefined, 'return=minimal'),
    })
    return res.ok
  } catch {
    return false
  }
}

// ----------------------------------------------------------------------------
// Project Invitations (Owner -> Student)
// ----------------------------------------------------------------------------

export interface ProjectInvitationItem {
  id: string
  projectId: string
  fromUserId: string
  toUserId: string
  note: string
  status: 'pending' | 'accepted' | 'declined'
  createdAt: string
  projectTitle: string
  projectCollege: string
  projectImage: string | null
  fromName: string
  fromCollege: string
  fromAvatar: string | null
}

export async function dbFetchProjectInvitations(
  userId: string,
): Promise<{ incoming: ProjectInvitationItem[]; sentIds: string[] } | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/project_invitations?or=(to_user_id.eq.${encodeURIComponent(userId)},from_user_id.eq.${encodeURIComponent(userId)})&select=*&order=created_at.desc`,
      { method: 'GET', headers: getHeaders() },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as {
      id: string
      project_id: string
      from_user_id: string
      to_user_id: string
      note: string
      status: 'pending' | 'accepted' | 'declined'
      created_at: string
    }[]
    if (rows.length === 0) return { incoming: [], sentIds: [] }

    const projectIds = Array.from(new Set(rows.map((r) => r.project_id)))
    const senderIds = Array.from(new Set(rows.map((r) => r.from_user_id)))

    const [projRes, profRes] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/projects?id=in.(${projectIds.map(encodeURIComponent).join(',')})&select=id,title,college,image`,
        { method: 'GET', headers: getHeaders() },
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/profiles?id=in.(${senderIds.map(encodeURIComponent).join(',')})&select=id,name,college,avatar_url`,
        { method: 'GET', headers: getHeaders() },
      ),
    ])

    const projMap = new Map<string, { title: string; college: string; image: string | null }>()
    if (projRes.ok) {
      const pRows = (await projRes.json()) as { id: string; title: string; college: string; image: string | null }[]
      for (const p of pRows) projMap.set(p.id, { title: p.title, college: p.college, image: p.image })
    }

    const profMap = new Map<string, { name: string; college: string; avatar_url: string | null }>()
    if (profRes.ok) {
      const uRows = (await profRes.json()) as { id: string; name: string; college: string; avatar_url: string | null }[]
      for (const u of uRows) profMap.set(u.id, { name: u.name, college: u.college, avatar_url: u.avatar_url })
    }

    const incoming: ProjectInvitationItem[] = []
    const sentIds: string[] = []
    for (const r of rows) {
      if (r.to_user_id === userId && r.status === 'pending') {
        const proj = projMap.get(r.project_id)
        const sender = profMap.get(r.from_user_id)
        incoming.push({
          id: r.id,
          projectId: r.project_id,
          fromUserId: r.from_user_id,
          toUserId: r.to_user_id,
          note: r.note || '',
          status: r.status,
          createdAt: r.created_at,
          projectTitle: proj?.title || 'Project',
          projectCollege: proj?.college || '',
          projectImage: proj?.image ?? null,
          fromName: sender?.name || 'Project Lead',
          fromCollege: sender?.college || '',
          fromAvatar: sender?.avatar_url ?? null,
        })
      }
      if (r.from_user_id === userId && r.status === 'pending') {
        sentIds.push(`${r.project_id}:${r.to_user_id}`)
      }
    }
    return { incoming, sentIds }
  } catch {
    return null
  }
}

export async function dbSendProjectInvitation(
  projectId: string,
  fromUserId: string,
  toUserId: string,
  note: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured() || !loadToken()) return { ok: false, error: 'Not signed in' }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_invitations`, {
      method: 'POST',
      headers: getHeaders(undefined, 'return=minimal,resolution=merge-duplicates'),
      body: JSON.stringify({
        project_id: projectId,
        from_user_id: fromUserId,
        to_user_id: toUserId,
        note: note.trim(),
        status: 'pending',
      }),
    })
    if (!res.ok) {
      const msg = await res.text().catch(() => `HTTP ${res.status}`)
      return { ok: false, error: msg || `HTTP ${res.status}` }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

export async function dbRespondToProjectInvitation(
  inviteId: string,
  status: 'accepted' | 'declined',
  projectId?: string,
  userId?: string,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_invitations?id=eq.${encodeURIComponent(inviteId)}`, {
      method: 'PATCH',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({ status }),
    })
    if (!res.ok) return false
    if (status === 'accepted' && projectId && userId) {
      // Ensure accepted invitee also has an accepted project_requests row so Team Workspace RLS grants access
      await fetch(`${SUPABASE_URL}/rest/v1/project_requests`, {
        method: 'POST',
        headers: getHeaders(undefined, 'return=minimal,resolution=merge-duplicates'),
        body: JSON.stringify({
          project_id: projectId,
          user_id: userId,
          note: 'Accepted project invitation',
          status: 'accepted',
        }),
      }).catch(() => undefined)
      await dbAddMemberToConversation(projectId, userId, 'Member').catch(() => undefined)
    }
    return true
  } catch {
    return false
  }
}


// ----------------------------------------------------------------------------
// Idea Incubator: Upvotes & Comments + Team Workspace Milestones
// ----------------------------------------------------------------------------

export async function dbFetchProjectUpvotes(
  currentUserId: string | null,
): Promise<{ counts: Record<string, number>; myUpvotedIds: string[] } | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_upvotes?select=project_id,user_id`, {
      method: 'GET',
      headers: getHeaders(),
    })
    if (!res.ok) return null
    const rows = (await res.json()) as { project_id: string; user_id: string }[]
    const counts: Record<string, number> = {}
    const myUpvotedIds: string[] = []
    for (const r of rows) {
      counts[r.project_id] = (counts[r.project_id] ?? 0) + 1
      if (currentUserId && r.user_id === currentUserId) {
        myUpvotedIds.push(r.project_id)
      }
    }
    return { counts, myUpvotedIds }
  } catch {
    return null
  }
}

export async function dbToggleProjectUpvote(
  projectId: string,
  userId: string,
  upvote: boolean,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    if (upvote) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/project_upvotes`, {
        method: 'POST',
        headers: getHeaders(undefined, 'return=minimal,resolution=merge-duplicates'),
        body: JSON.stringify({ project_id: projectId, user_id: userId }),
      })
      return res.ok
    }
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/project_upvotes?project_id=eq.${encodeURIComponent(projectId)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE', headers: getHeaders(undefined, 'return=minimal') },
    )
    return res.ok
  } catch {
    return false
  }
}

export async function dbFetchProjectComments(projectId: string): Promise<ProjectCommentItem[] | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/project_comments?project_id=eq.${encodeURIComponent(projectId)}&select=*&order=created_at.asc`,
      { method: 'GET', headers: getHeaders() },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as {
      id: string
      project_id: string
      user_id: string
      author_name: string
      author_college: string
      author_avatar: string | null
      text: string
      created_at: string
    }[]
    return rows.map((r) => ({
      id: r.id,
      projectId: r.project_id,
      userId: r.user_id,
      authorName: r.author_name,
      authorCollege: r.author_college || '',
      authorAvatar: r.author_avatar ?? null,
      text: r.text,
      createdAt: r.created_at,
    }))
  } catch {
    return null
  }
}

export async function dbCreateProjectComment(
  comment: ProjectCommentItem,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_comments`, {
      method: 'POST',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({
        id: comment.id,
        project_id: comment.projectId,
        user_id: comment.userId,
        author_name: comment.authorName,
        author_college: comment.authorCollege,
        author_avatar: comment.authorAvatar,
        text: comment.text,
      }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function dbFetchProjectMilestones(projectId: string): Promise<ProjectMilestoneItem[] | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/project_milestones?project_id=eq.${encodeURIComponent(projectId)}&select=*&order=created_at.asc`,
      { method: 'GET', headers: getHeaders() },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as {
      id: string
      project_id: string
      title: string
      due_date: string
      completed: boolean
      created_at: string
    }[]
    return rows.map((r) => ({
      id: r.id,
      projectId: r.project_id,
      title: r.title,
      dueDate: r.due_date || '',
      completed: Boolean(r.completed),
      createdAt: r.created_at,
    }))
  } catch {
    return null
  }
}

export async function dbCreateProjectMilestone(
  ms: ProjectMilestoneItem,
  createdBy: string,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_milestones`, {
      method: 'POST',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({
        id: ms.id,
        project_id: ms.projectId,
        title: ms.title,
        due_date: ms.dueDate,
        completed: ms.completed,
        created_by: createdBy,
      }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function dbToggleProjectMilestone(id: string, completed: boolean): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_milestones?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({ completed }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function dbDeleteProjectMilestone(id: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_milestones?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getHeaders(undefined, 'return=minimal'),
    })
    return res.ok
  } catch {
    return false
  }
}

// ----------------------------------------------------------------------------
// Community Forum Posts & Upvotes
// ----------------------------------------------------------------------------

export async function dbFetchCommunityPosts(
  currentUserId: string | null,
): Promise<{ posts: CommunityPostItem[]; counts: Record<string, number>; myUpvotedIds: string[] } | null> {
  if (!isSupabaseConfigured() || !loadToken()) return null
  try {
    const [pRes, uRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/community_posts?select=*&order=created_at.desc`, {
        method: 'GET',
        headers: getHeaders(),
      }),
      fetch(`${SUPABASE_URL}/rest/v1/community_post_upvotes?select=post_id,user_id`, {
        method: 'GET',
        headers: getHeaders(),
      }),
    ])
    if (!pRes.ok) return null
    const pRows = (await pRes.json()) as {
      id: string
      user_id: string
      author_name: string
      author_college: string
      author_role: string
      author_avatar: string | null
      topic: CommunityPostItem['topic']
      title: string
      body: string
      created_at: string
    }[]
    const counts: Record<string, number> = {}
    const myUpvotedIds: string[] = []
    if (uRes.ok) {
      const uRows = (await uRes.json()) as { post_id: string; user_id: string }[]
      for (const u of uRows) {
        counts[u.post_id] = (counts[u.post_id] ?? 0) + 1
        if (currentUserId && u.user_id === currentUserId) {
          myUpvotedIds.push(u.post_id)
        }
      }
    }
    return {
      posts: pRows.map((p) => ({
        id: p.id,
        userId: p.user_id,
        authorName: p.author_name,
        authorCollege: p.author_college || '',
        authorRole: p.author_role || 'Student',
        authorAvatar: p.author_avatar ?? null,
        topic: p.topic || 'General',
        title: p.title,
        body: (p.body || '').replace(/\\n/g, '\n'),
        createdAt: p.created_at,
      })),
      counts,
      myUpvotedIds,
    }
  } catch {
    return null
  }
}

export async function dbCreateCommunityPost(post: CommunityPostItem): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/community_posts`, {
      method: 'POST',
      headers: getHeaders(undefined, 'return=minimal'),
      body: JSON.stringify({
        id: post.id,
        user_id: post.userId,
        author_name: post.authorName,
        author_college: post.authorCollege,
        author_role: post.authorRole,
        author_avatar: post.authorAvatar,
        topic: post.topic,
        title: post.title,
        body: post.body,
      }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function dbToggleCommunityUpvote(
  postId: string,
  userId: string,
  upvote: boolean,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    if (upvote) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/community_post_upvotes`, {
        method: 'POST',
        headers: getHeaders(undefined, 'return=minimal,resolution=merge-duplicates'),
        body: JSON.stringify({ post_id: postId, user_id: userId }),
      })
      return res.ok
    }
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/community_post_upvotes?post_id=eq.${encodeURIComponent(postId)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE', headers: getHeaders(undefined, 'return=minimal') },
    )
    return res.ok
  } catch {
    return false
  }
}

export async function dbDeleteCommunityPost(postId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !loadToken()) return false
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/community_posts?id=eq.${encodeURIComponent(postId)}`, {
      method: 'DELETE',
      headers: getHeaders(undefined, 'return=minimal'),
    })
    return res.ok
  } catch {
    return false
  }
}
