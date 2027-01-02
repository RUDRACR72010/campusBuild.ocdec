import './dashboard.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BRAND } from '../signup-flow-web/data'
import { Logo, LogoMark } from '../signup-flow-web/parts'
import type { AccountResult } from '../signup-flow-web/useSignupFlow'
import {
  dbAddMemberToConversation,
  dbCreateConversation,
  dbCreateHackathon,
  dbCreateProject,
  dbCreateProjectComment,
  dbFetchConversations,
  dbFetchDirectoryProfiles,
  dbFetchFriendData,
  dbFetchHackathons,
  dbFetchIncomingRequests,
  dbFetchInvitedIds,
  dbFetchMyRequests,
  dbFetchProfile,
  dbFetchProjectComments,
  dbFetchProjectInvitations,
  dbFetchProjects,
  dbFetchProjectTasks,
  dbFetchProjectUpvotes,
  dbGetCurrentUserId,
  dbRemoveTeamInvite,
  dbRequestJoinProject,
  dbRespondToFriendRequest,
  dbRespondToProjectInvitation,
  dbRespondToRequest,
  dbSendMessage,
  dbSendProjectInvitation,
  dbSendTeamInvite,
  dbToggleHackathonRegistration,
  dbToggleProjectUpvote,
  dbUpdateMessage,
  dbUpdateProjectMembersCount,
  dbUpsertProfile,
  dbWithdrawJoinRequest,
  rowToChatMessage,
  type FriendRequestItem,
  type IncomingJoinRequest,
  type MessageRow,
  type ProjectInvitationItem,
} from '../lib/supabaseDb'
import { getSupabaseClient } from '../lib/supabaseClient'
import { isSupabaseConfigured, supabaseDeleteOwnAccount } from '../lib/supabaseAuth'
import { uploadCampusImage } from '../lib/supabaseStorage'
import { INITIAL_GROUPS, INITIAL_PROJECTS, PROJECT_COVERS, TEAMMATES, type ChatGroup, type ChatMessage, type DashboardTab, type HackathonItem, type ProjectCommentItem, type ProjectItem, type ProjectTaskItem, type TeammateItem } from './data'
import { computeProjectMatch, computeTeammateMatch, MARKETPLACE_SKILLS, PROJECT_CATEGORIES } from './matching'
import { GroupChat } from './GroupChat'
import { TeamWorkspace } from './TeamWorkspace'
import { AdminPanel } from './AdminPanel'
import { StudentProfileModal } from './StudentProfileModal'
import { InviteToProjectModal } from './InviteToProjectModal'
import { HackathonsView } from './HackathonsView'
import { AchievementsPanel } from './AchievementsPanel'
import { StudentHomeDashboard } from './StudentHomeDashboard'
import { CommunityHub } from './CommunityHub'
import { isAdminEmail } from '../lib/supabaseAdmin'
import {
  BellIcon,
  CameraIcon,
  CheckIcon,
  CompassIcon,
  GithubIcon,
  LayersIcon,
  LogOutIcon,
  MessageIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
  VerifiedIcon,
  XIcon,
} from './icons'

export interface DashboardProps {
  user: AccountResult
  initialTab?: DashboardTab
  onUpdateUser: (next: AccountResult) => void
  onLogout: () => void
}

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0]!.toUpperCase())
    .slice(0, 2)
    .join('')

function Avatar({ src, name, size = 36 }: { src: string | null; name: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setFailed(false)
  }, [src])
  if (src && !failed) {
    return (
      <img
        key={src}
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
      />
    )
  }
  return (
    <span
      className="grid place-items-center rounded-full font-bold text-white shrink-0"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.36),
        background: 'linear-gradient(140deg, #0f172a, #2563eb)',
      }}
    >
      {initialsOf(name) || 'S'}
    </span>
  )
}

const NAV_ITEMS: { id: DashboardTab; label: string; icon: typeof CompassIcon }[] = [
  { id: 'home', label: 'Dashboard', icon: UserIcon },
  { id: 'discover', label: 'Discover', icon: CompassIcon },
  { id: 'teammates', label: 'Teammates', icon: UsersIcon },
  { id: 'teams', label: 'Teams', icon: LayersIcon },
  { id: 'hackathons', label: 'Events', icon: TrophyIcon },
  { id: 'community', label: 'Community', icon: MessageIcon },
  { id: 'messages', label: 'Chats', icon: MessageIcon },
]

export function Dashboard({ user, initialTab = 'discover', onUpdateUser, onLogout }: DashboardProps) {
  const [tab, setTab] = useState<DashboardTab>(() => {
    try {
      const saved = localStorage.getItem('cb_active_tab_v1') as DashboardTab | null
      const valid: DashboardTab[] = ['home', 'discover', 'teammates', 'teams', 'messages', 'hackathons', 'community', 'profile', 'admin']
      if (saved && valid.includes(saved)) return saved
    } catch {
      /* ignore */
    }
    return initialTab
  })
  const [search, setSearch] = useState('')
  const [skillFilter, setSkillFilter] = useState<string>('All')
  const [collegeScope, setCollegeScope] = useState<'all' | 'my_college' | 'cross_college'>('all')
  const [selectedCollege, setSelectedCollege] = useState<string>('All')
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Project' | 'Hackathon' | 'Startup' | 'Research'>('All')
  const [sortByMatch, setSortByMatch] = useState<boolean>(true)
  const [networkTab, setNetworkTab] = useState<'discover' | 'connections' | 'requests'>('discover')
  const [projects, setProjects] = useState<ProjectItem[]>(() => (isSupabaseConfigured() ? [] : INITIAL_PROJECTS))
  const [contacts, setContacts] = useState<TeammateItem[]>(() => {
    if (isSupabaseConfigured()) return []
    try {
      const saved = localStorage.getItem('cb_contacts_v1')
      return saved ? (JSON.parse(saved) as TeammateItem[]) : TEAMMATES
    } catch {
      return TEAMMATES
    }
  })
  const [groups, setGroups] = useState<ChatGroup[]>(() => {
    if (isSupabaseConfigured()) return []
    try {
      const saved = localStorage.getItem('cb_groups_v1')
      return saved ? (JSON.parse(saved) as ChatGroup[]) : INITIAL_GROUPS
    } catch {
      return INITIAL_GROUPS
    }
  })
  const [activeGroupId, setActiveGroupId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('cb_active_group_v1')
      if (saved) return saved
    } catch {
      /* ignore */
    }
    return isSupabaseConfigured() ? '' : INITIAL_GROUPS[0]!.id
  })
  const [hydrating, setHydrating] = useState<boolean>(() => isSupabaseConfigured())

  useEffect(() => {
    try {
      localStorage.setItem('cb_active_tab_v1', tab)
    } catch {
      /* ignore */
    }
    window.scrollTo({ top: 0 })
    scrollRef.current?.scrollTo({ top: 0 })
  }, [tab])

  useEffect(() => {
    try {
      if (activeGroupId) localStorage.setItem('cb_active_group_v1', activeGroupId)
    } catch {
      /* ignore */
    }
  }, [activeGroupId])

  useEffect(() => {
    try {
      localStorage.setItem('cb_contacts_v1', JSON.stringify(contacts))
    } catch {
      /* ignore quota errors */
    }
  }, [contacts])

  useEffect(() => {
    try {
      localStorage.setItem('cb_groups_v1', JSON.stringify(groups))
    } catch {
      /* ignore quota errors */
    }
  }, [groups])
  const [requestedIds, setRequestedIds] = useState<string[]>([])
  const [acceptedProjectIds, setAcceptedProjectIds] = useState<string[]>([])
  const [invitedIds, setInvitedIds] = useState<string[]>([])
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null)
  const [workspaceProject, setWorkspaceProject] = useState<ProjectItem | null>(null)
  const [joinNote, setJoinNote] = useState('')
  const [showPostModal, setShowPostModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [ideaErrors, setIdeaErrors] = useState<{ title?: string; summary?: string }>({})
  const ideaTitleRef = useRef<HTMLInputElement>(null)
  const ideaSummaryRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showNotifMenu, setShowNotifMenu] = useState(false)
  const [seenNotifIds, setSeenNotifIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('cb_seen_notifs_v1')
      return saved ? (JSON.parse(saved) as string[]) : []
    } catch {
      return []
    }
  })
  const [toast, setToast] = useState<{ msg: string; action?: { target: DashboardTab; groupId?: string; projectId?: string } } | null>(null)
  const [chatFocusTick, setChatFocusTick] = useState(0)

  // Post idea form
  const [ideaTitle, setIdeaTitle] = useState('')
  const [ideaSummary, setIdeaSummary] = useState('')
  const [ideaCoverUrl, setIdeaCoverUrl] = useState<string>('')
  const [uploadingCover, setUploadingCover] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [ideaMax, setIdeaMax] = useState(4)
  const [ideaCategory, setIdeaCategory] = useState<'Project' | 'Hackathon' | 'Startup' | 'Research'>('Project')
  const [ideaVisibility, setIdeaVisibility] = useState<'public' | 'college_only'>('public')
  const [editVisibility, setEditVisibility] = useState<'public' | 'college_only'>('public')
  const [editMemberRole, setEditMemberRole] = useState<'Student' | 'Senior' | 'Alumni' | 'Mentor'>('Student')
  const [upvoteCounts, setUpvoteCounts] = useState<Record<string, number>>({})
  const [myUpvotedIds, setMyUpvotedIds] = useState<string[]>([])
  const [projectComments, setProjectComments] = useState<ProjectCommentItem[]>([])
  const [commentDraft, setCommentDraft] = useState('')
  const [slotSkills, setSlotSkills] = useState<string[]>(['Backend', 'UI/UX', 'AI / ML', 'App Dev', 'DevOps'])
  const [customSlotSkills, setCustomSlotSkills] = useState<string[]>(['', '', '', '', ''])

  // Editable profile state
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null)
  const [isLiveDb, setIsLiveDb] = useState(false)
  const [incomingRequests, setIncomingRequests] = useState<IncomingJoinRequest[]>([])
  const [incomingFriends, setIncomingFriends] = useState<FriendRequestItem[]>([])
  const [friendIds, setFriendIds] = useState<string[]>([])
  const [incomingProjectInvites, setIncomingProjectInvites] = useState<ProjectInvitationItem[]>([])
  const [sentProjectInviteKeys, setSentProjectInviteKeys] = useState<string[]>([])
  const [viewingStudent, setViewingStudent] = useState<TeammateItem | null>(null)
  const [invitingStudent, setInvitingStudent] = useState<TeammateItem | null>(null)
  const [hackathons, setHackathons] = useState<HackathonItem[]>([])
  const [registeredHackIds, setRegisteredHackIds] = useState<string[]>([])
  const [hackRegCounts, setHackRegCounts] = useState<Record<string, number>>({})
  const [tasksByProject, setTasksByProject] = useState<Record<string, ProjectTaskItem[]>>({})
  const [editCollege, setEditCollege] = useState(user.college)
  const [editSkills, setEditSkills] = useState<string[]>(user.skills)
  const [editBio, setEditBio] = useState('Building real-world student projects and looking to collaborate across colleges.')
  const [editGithub, setEditGithub] = useState(`github.com/${user.username}`)
  const [editLinkedin, setEditLinkedin] = useState('')
  const [editPortfolio, setEditPortfolio] = useState('')
  const [editYearBranch, setEditYearBranch] = useState('')
  const [editAvailability, setEditAvailability] = useState('Open to team up')

  // Load extra profile fields from localStorage fallback
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`cb_profile_extra_v1_${user.email}`)
      if (!raw) return
      const saved = JSON.parse(raw) as Record<string, string>
      if (saved.linkedin) setEditLinkedin(saved.linkedin)
      if (saved.portfolio) setEditPortfolio(saved.portfolio)
      if (saved.yearBranch) setEditYearBranch(saved.yearBranch)
      if (saved.availability) setEditAvailability(saved.availability)
    } catch {
      /* ignore */
    }
  }, [user.email])

  // Hydrate real multi-user data from Supabase (profiles, projects, requests, invites, live conversations)
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const uid = await dbGetCurrentUserId()
      if (cancelled) return
      setSupabaseUserId(uid)

      const [remoteProjects, remoteProfiles] = await Promise.all([
        dbFetchProjects(uid, PROJECT_COVERS),
        dbFetchDirectoryProfiles(uid),
      ])
      if (cancelled) return

      if (remoteProjects !== null) {
        setIsLiveDb(true)
        setProjects(remoteProjects)
      }
      if (remoteProfiles !== null) {
        setContacts(remoteProfiles)
      }

      if (!uid) {
        setHydrating(false)
        return
      }
      const myIds = (remoteProjects ?? []).filter((p) => p.isMine).map((p) => p.id)
      const [myReqs, invIds, profile, convs, incoming, friendData, projInvData, hackData, upvoteData] = await Promise.all([
        dbFetchMyRequests(uid),
        dbFetchInvitedIds(uid),
        dbFetchProfile(uid),
        dbFetchConversations(uid, PROJECT_COVERS),
        dbFetchIncomingRequests(myIds),
        dbFetchFriendData(uid),
        dbFetchProjectInvitations(uid),
        dbFetchHackathons(uid),
        dbFetchProjectUpvotes(uid),
      ])
      if (cancelled) return
      if (upvoteData) {
        setUpvoteCounts(upvoteData.counts)
        setMyUpvotedIds(upvoteData.myUpvotedIds)
      }
      if (hackData) {
        setHackathons(hackData.items)
        setRegisteredHackIds(hackData.registeredIds)
        setHackRegCounts(hackData.counts)
      }
      if (myReqs) {
        setRequestedIds(myReqs.filter((r) => r.status === 'pending').map((r) => r.projectId))
        setAcceptedProjectIds(myReqs.filter((r) => r.status === 'accepted').map((r) => r.projectId))
      }
      if (invIds) setInvitedIds(invIds)
      if (friendData) {
        setIncomingFriends(friendData.incoming)
        setInvitedIds(friendData.sentPendingIds)
        setFriendIds(friendData.friendIds)
      }
      if (incoming) setIncomingRequests(incoming)
      if (projInvData) {
        setIncomingProjectInvites(projInvData.incoming)
        setSentProjectInviteKeys(projInvData.sentIds)
      }
      if (convs !== null) {
        setGroups(convs)
        setActiveGroupId((cur) => {
          if (cur && convs.some((c) => c.id === cur)) return cur
          try {
            const saved = localStorage.getItem('cb_active_group_v1')
            if (saved && convs.some((c) => c.id === saved)) return saved
          } catch {
            /* ignore */
          }
          return convs[0]?.id ?? ''
        })
      }
      if (profile) {
        if (profile.college) setEditCollege(profile.college)
        if (Array.isArray(profile.skills) && profile.skills.length > 0) setEditSkills(profile.skills)
        if (profile.bio) setEditBio(profile.bio)
        if (profile.github_url) setEditGithub(profile.github_url)
        if (profile.linkedin_url) setEditLinkedin(profile.linkedin_url)
        if (profile.portfolio_url) setEditPortfolio(profile.portfolio_url)
        if (profile.year_branch) setEditYearBranch(profile.year_branch)
        if (profile.availability) setEditAvailability(profile.availability)
        if (profile.visibility === 'college_only' || profile.visibility === 'public') setEditVisibility(profile.visibility)
        if (profile.member_role === 'Student' || profile.member_role === 'Senior' || profile.member_role === 'Alumni' || profile.member_role === 'Mentor') {
          setEditMemberRole(profile.member_role)
        }
        // Always sync saved profile photo from public.profiles so edited avatars persist after refresh!
        if (profile.avatar_url && profile.avatar_url !== user.photo) {
          onUpdateUser({ ...user, photo: profile.avatar_url })
        }
      } else {
        // Ensure existing auth accounts also appear in the real Find Teammates directory
        void dbUpsertProfile({
          id: uid,
          email: user.email,
          name: user.name,
          username: user.username,
          college: user.college || 'Your College',
          skills: user.skills.length > 0 ? user.skills : ['Frontend'],
          bio: editBio,
          github_url: editGithub,
          avatar_url: user.photo,
        })
      }
      if (!cancelled) setHydrating(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const myProjectIdsRef = useRef<string[]>([])
  const groupsRef = useRef<ChatGroup[]>([])
  const seenFriendReqIdsRef = useRef<Set<string>>(new Set())
  const seenJoinReqIdsRef = useRef<Set<string>>(new Set())
  const seenProjectInvIdsRef = useRef<Set<string>>(new Set())
  const hasHydratedRefs = useRef(false)

  useEffect(() => {
    myProjectIdsRef.current = projects.filter((p) => p.isMine).map((p) => p.id)
  }, [projects])

  useEffect(() => {
    groupsRef.current = groups
  }, [groups])

  // Track initial IDs so pop-up toasts only fire for NEW incoming requests after load
  useEffect(() => {
    if (!hydrating && !hasHydratedRefs.current) {
      hasHydratedRefs.current = true
      seenFriendReqIdsRef.current = new Set(incomingFriends.map((f) => f.id))
      seenJoinReqIdsRef.current = new Set(incomingRequests.map((r) => r.id))
      seenProjectInvIdsRef.current = new Set(incomingProjectInvites.map((i) => i.id))
      return
    }
    if (!hasHydratedRefs.current) return
    for (const f of incomingFriends) {
      if (!seenFriendReqIdsRef.current.has(f.id)) {
        seenFriendReqIdsRef.current.add(f.id)
        notify(`👋 ${f.name} sent you a friend request!`, { target: 'teammates' })
      }
    }
    for (const r of incomingRequests) {
      if (r.status === 'pending' && !seenJoinReqIdsRef.current.has(r.id)) {
        seenJoinReqIdsRef.current.add(r.id)
        notify(`🚀 ${r.applicantName} requested to join your project!`, { target: 'teams' })
      }
    }
    for (const inv of incomingProjectInvites) {
      if (!seenProjectInvIdsRef.current.has(inv.id)) {
        seenProjectInvIdsRef.current.add(inv.id)
        notify(`🤝 ${inv.fromName} invited you to join ${inv.projectTitle}!`, { target: 'teams' })
      }
    }
  }, [hydrating, incomingFriends, incomingRequests, incomingProjectInvites])

  // Subscribe to Supabase Realtime for live messages, new projects, DMs & friend/join requests
  useEffect(() => {
    if (!isLiveDb || !supabaseUserId) return
    const sb = getSupabaseClient()
    if (!sb) return

    const refreshIncoming = () => {
      const myIds = myProjectIdsRef.current
      if (myIds.length === 0) return
      void dbFetchIncomingRequests(myIds).then((list) => {
        if (list) setIncomingRequests(list)
      })
    }

    const refreshFriends = () => {
      void dbFetchFriendData(supabaseUserId).then((friendData) => {
        if (!friendData) return
        setIncomingFriends(friendData.incoming)
        setInvitedIds(friendData.sentPendingIds)
        setFriendIds(friendData.friendIds)
      })
    }

    const refreshConvs = () => {
      void dbFetchConversations(supabaseUserId, PROJECT_COVERS).then((convs) => {
        if (convs === null) return
        setGroups((prev) => {
          // Merge cleanly so polling never flickers, drops just-sent messages, or reverts an edited DP
          const prevById = new Map(prev.map((g) => [g.id, g]))
          return convs.map((next) => {
            const old = prevById.get(next.id)
            if (!old) return next
            const remoteIds = new Set(next.messages.map((m) => m.id))
            const pendingLocal = old.messages.filter(
              (m) => (m.id.startsWith('me-') || m.id.startsWith('fwd-')) && !remoteIds.has(m.id),
            )
            const mergedMsgs = pendingLocal.length > 0 ? [...next.messages, ...pendingLocal] : next.messages
            return {
              ...next,
              unread: old.unread,
              messages: mergedMsgs,
            }
          })
        })
      })
    }

    const channel = sb
      .channel(`campusbuild-live-${supabaseUserId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as MessageRow
          if (!row?.id || !row.conversation_id) return
          const msg = rowToChatMessage(row, supabaseUserId)
          const existsInGroups = groupsRef.current.some((g) => g.id === row.conversation_id)
          if (!existsInGroups) {
            refreshConvs()
            if (!msg.isMe && !msg.system) {
              notify(`💬 New message from ${msg.senderName}`, { target: 'messages', groupId: row.conversation_id })
            }
            return
          }
          setGroups((prev) =>
            prev.map((g) => {
              if (g.id !== row.conversation_id) return g
              if (g.messages.some((m) => m.id === msg.id)) return g
              return {
                ...g,
                unread: tab === 'messages' && activeGroupId === g.id ? 0 : g.unread + (msg.isMe ? 0 : 1),
                messages: [...g.messages, msg],
              }
            }),
          )
          if (!msg.isMe && !msg.system && (tab !== 'messages' || activeGroupId !== row.conversation_id)) {
            notify(`💬 New message from ${msg.senderName}`, { target: 'messages', groupId: row.conversation_id })
          }
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as MessageRow
          if (!row?.id || !row.conversation_id) return
          const updated = rowToChatMessage(row, supabaseUserId)
          setGroups((prev) =>
            prev.map((g) =>
              g.id !== row.conversation_id
                ? g
                : { ...g, messages: g.messages.map((m) => (m.id === updated.id ? updated : m)) },
            ),
          )
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'project_requests' },
        () => {
          refreshIncoming()
          void dbFetchMyRequests(supabaseUserId).then((myReqs) => {
            if (!myReqs) return
            setRequestedIds(myReqs.filter((r) => r.status === 'pending').map((r) => r.projectId))
            setAcceptedProjectIds(myReqs.filter((r) => r.status === 'accepted').map((r) => r.projectId))
          })
          refreshConvs()
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'projects' },
        () => {
          void dbFetchProjects(supabaseUserId, PROJECT_COVERS).then((list) => {
            if (list) setProjects(list)
          })
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team_invites' },
        refreshFriends,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'project_invitations' },
        () => {
          void dbFetchProjectInvitations(supabaseUserId).then((res) => {
            if (!res) return
            setIncomingProjectInvites(res.incoming)
            setSentProjectInviteKeys(res.sentIds)
          })
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        refreshConvs,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversation_members' },
        refreshConvs,
      )
      .subscribe()

    // Lightweight 5s safety sync while tab is visible (guarantees live friend pop-ups & DMs!)
    const poll = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      refreshFriends()
      refreshIncoming()
      refreshConvs()
    }, 5000)

    return () => {
      window.clearInterval(poll)
      void sb.removeChannel(channel)
    }
  }, [isLiveDb, supabaseUserId, tab, activeGroupId])

  // Also refresh incoming requests whenever opening the Teams tab or posting a project
  const myProjectCount = useMemo(() => projects.filter((p) => p.isMine).length, [projects])
  useEffect(() => {
    if (tab !== 'teams' || !isLiveDb || !supabaseUserId) return
    const myIds = myProjectIdsRef.current
    if (myIds.length > 0) {
      void dbFetchIncomingRequests(myIds).then((list) => {
        if (list) setIncomingRequests(list)
      })
    }
    void dbFetchMyRequests(supabaseUserId).then((myReqs) => {
      if (!myReqs) return
      setRequestedIds(myReqs.filter((r) => r.status === 'pending').map((r) => r.projectId))
      setAcceptedProjectIds(myReqs.filter((r) => r.status === 'accepted').map((r) => r.projectId))
    })
    void dbFetchProjectInvitations(supabaseUserId).then((res) => {
      if (!res) return
      setIncomingProjectInvites(res.incoming)
      setSentProjectInviteKeys(res.sentIds)
    })
  }, [tab, isLiveDb, supabaseUserId, myProjectCount])

  // Refresh real friend requests & student directory whenever opening Find Teammates
  useEffect(() => {
    if (tab !== 'teammates' || !isLiveDb || !supabaseUserId) return
    void Promise.all([
      dbFetchDirectoryProfiles(supabaseUserId),
      dbFetchFriendData(supabaseUserId),
    ]).then(([remoteProfiles, friendData]) => {
      if (remoteProfiles !== null) setContacts(remoteProfiles)
      if (friendData) {
        setIncomingFriends(friendData.incoming)
        setInvitedIds(friendData.sentPendingIds)
        setFriendIds(friendData.friendIds)
      }
    })
  }, [tab, isLiveDb, supabaseUserId])

  // Refresh real conversations whenever opening the Chats tab
  useEffect(() => {
    if (tab !== 'messages' || !isLiveDb || !supabaseUserId) return
    void dbFetchConversations(supabaseUserId, PROJECT_COVERS).then((convs) => {
      if (convs !== null) {
        setGroups(convs)
        if (convs.length > 0 && !convs.some((c) => c.id === activeGroupId)) {
          setActiveGroupId(convs[0]!.id)
        }
      }
    })
  }, [tab, isLiveDb, supabaseUserId])

  const playChime = () => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return
      const ctx = new Ctx()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(660, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08)
      gain.gain.setValueAtTime(0.06, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.2)
    } catch {
      /* ignore autoplay blocks */
    }
  }

  const notify = (msg: string, action?: { target: DashboardTab; groupId?: string; projectId?: string }) => {
    setToast({ msg, action })
    if (msg.startsWith('💬') || msg.startsWith('👋') || msg.startsWith('🚀')) {
      playChime()
    }
    window.setTimeout(() => setToast((cur) => (cur?.msg === msg ? null : cur)), action ? 4500 : 3000)
  }

  const openNotification = (action: { target: DashboardTab; groupId?: string; projectId?: string }) => {
    setShowNotifMenu(false)
    setShowProfileMenu(false)
    setToast(null)
    if (action.target === 'messages') {
      if (action.groupId) {
        selectGroup(action.groupId)
        setChatFocusTick((t) => t + 1)
      }
      setTab('messages')
      if (isLiveDb && supabaseUserId) {
        void dbFetchConversations(supabaseUserId, PROJECT_COVERS).then((convs) => {
          if (convs !== null) setGroups(convs)
        })
      }
      return
    }
    if (action.target === 'teammates') {
      setTab('teammates')
      if (isLiveDb && supabaseUserId) {
        void dbFetchFriendData(supabaseUserId).then((friendData) => {
          if (!friendData) return
          setIncomingFriends(friendData.incoming)
          setInvitedIds(friendData.sentPendingIds)
          setFriendIds(friendData.friendIds)
        })
      }
      return
    }
    if (action.target === 'teams') {
      setTab('teams')
      if (action.projectId) {
        const proj = projects.find((p) => p.id === action.projectId)
        if (proj) setWorkspaceProject(proj)
      }
      if (isLiveDb && supabaseUserId) {
        const myIds = myProjectIdsRef.current
        if (myIds.length > 0) {
          void dbFetchIncomingRequests(myIds).then((list) => {
            if (list) setIncomingRequests(list)
          })
        }
      }
      return
    }
    setTab(action.target)
  }

  // Global rule: close any dropdown/popup on outside click, and close modals/popups on Escape
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (!target?.closest('[data-nav-popup]')) {
        setShowNotifMenu(false)
        setShowProfileMenu(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setShowNotifMenu(false)
      setShowProfileMenu(false)
      setSelectedProject(null)
      setWorkspaceProject(null)
      setShowPostModal(false)
      setViewingStudent(null)
      setInvitingStudent(null)
      setShowDeleteModal(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const KNOWN_ACRONYMS = new Set(['iit', 'nit', 'iiit', 'bits', 'dtu', 'vit', 'srm', 'aktu', 'lpcps', 'bhu', 'du', 'jnu', 'nsut', 'amity', 'cu', 'lpu'])
  const normalizeCollege = (value?: string | null) => (value || '').trim().toLowerCase()
  const isLikelyJunkCollege = (value?: string | null) => {
    const n = normalizeCollege(value)
    if (!n || n.length < 2) return true
    if (KNOWN_ACRONYMS.has(n)) return false
    // Reject obvious random keyboard mash with digits mixed inside short tokens (e.g. yt5dkj)
    if (/^[a-z0-9]{1,8}$/i.test(n) && /\d/.test(n) && !/\s/.test(n)) return true
    return false
  }
  const formatCollegeName = (value?: string | null) => {
    const clean = (value || '').trim().replace(/\s+/g, ' ')
    const low = clean.toLowerCase()
    if (KNOWN_ACRONYMS.has(low)) return low.toUpperCase()
    return clean
  }
  const isRealCollegeName = (value?: string | null) => {
    const n = normalizeCollege(value)
    if (!n || n === 'your college' || n === 'college not set' || n === 'not set') return false
    return !isLikelyJunkCollege(value)
  }
  const displayCollege = (value?: string | null) =>
    isRealCollegeName(value) ? formatCollegeName(value) : 'College not set'

  const myCollegeNorm = normalizeCollege(editCollege || user.college)
  const hasRealCollege = isRealCollegeName(editCollege || user.college)

  const isSameCollege = (college?: string | null) => {
    if (!hasRealCollege || !isRealCollegeName(college)) return false
    return normalizeCollege(college) === myCollegeNorm
  }

  // Always derive visible projects once so stat counts ALWAYS match rendered "All" cards
  const visibleProjects = useMemo(
    () =>
      projects.filter((p) => {
        if (p.visibility === 'college_only' && !p.isMine && !isSameCollege(p.college)) {
          return false
        }
        return true
      }),
    [projects, myCollegeNorm, hasRealCollege],
  )

  const allColleges = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of visibleProjects) {
      if (isRealCollegeName(p.college)) {
        const clean = formatCollegeName(p.college)
        const key = normalizeCollege(clean)
        if (!map.has(key)) map.set(key, clean)
      }
    }
    for (const t of contacts) {
      if (t.visibility === 'college_only' && !isSameCollege(t.college)) continue
      if (isRealCollegeName(t.college)) {
        const clean = formatCollegeName(t.college)
        const key = normalizeCollege(clean)
        if (!map.has(key)) map.set(key, clean)
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b))
  }, [visibleProjects, contacts, myCollegeNorm, hasRealCollege])

  // Load Idea Incubator comments whenever opening a project detail modal
  useEffect(() => {
    if (!selectedProject) {
      setProjectComments([])
      setCommentDraft('')
      return
    }
    let cancelled = false
    if (!isLiveDb || !supabaseUserId) return
    void dbFetchProjectComments(selectedProject.id).then((list) => {
      if (!cancelled && list !== null) setProjectComments(list)
    })
    return () => {
      cancelled = true
    }
  }, [selectedProject, isLiveDb, supabaseUserId])

  const handleToggleUpvote = (projectId: string) => {
    const already = myUpvotedIds.includes(projectId)
    const nextUpvote = !already
    setMyUpvotedIds((prev) => (nextUpvote ? [...prev, projectId] : prev.filter((id) => id !== projectId)))
    setUpvoteCounts((prev) => ({ ...prev, [projectId]: Math.max(0, (prev[projectId] ?? 0) + (nextUpvote ? 1 : -1)) }))
    if (isLiveDb && supabaseUserId) {
      void dbToggleProjectUpvote(projectId, supabaseUserId, nextUpvote)
    }
  }

  const handlePostComment = () => {
    if (!selectedProject) return
    const text = commentDraft.trim()
    if (!text) return
    const next: ProjectCommentItem = {
      id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      projectId: selectedProject.id,
      userId: supabaseUserId ?? 'me',
      authorName: user.name,
      authorCollege: editCollege || user.college,
      authorAvatar: user.photo,
      text,
      createdAt: new Date().toISOString(),
    }
    setProjectComments((prev) => [...prev, next])
    setCommentDraft('')
    if (isLiveDb && supabaseUserId) {
      void dbCreateProjectComment(next)
    }
    notify('Feedback posted!')
  }

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = visibleProjects.filter((p) => {
      const matchCat = categoryFilter === 'All' || (p.category || 'Project') === categoryFilter
      const matchSkill = skillFilter === 'All' || p.lookingFor.includes(skillFilter)
      const matchCollegeName = selectedCollege === 'All' || normalizeCollege(p.college) === normalizeCollege(selectedCollege)
      const itemHasCollege = isRealCollegeName(p.college)
      const same = isSameCollege(p.college)
      const matchScope =
        collegeScope === 'all' ||
        (collegeScope === 'my_college'
          ? hasRealCollege && same
          : hasRealCollege && itemHasCollege && !same)
      const matchQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.college.toLowerCase().includes(q) ||
        p.lookingFor.some((s) => s.toLowerCase().includes(q))
      return matchCat && matchSkill && matchCollegeName && matchScope && matchQuery
    })
    if (sortByMatch) {
      return [...list].sort(
        (a, b) =>
          computeProjectMatch(editSkills, editCollege || user.college, b) -
          computeProjectMatch(editSkills, editCollege || user.college, a),
      )
    }
    return list
  }, [visibleProjects, categoryFilter, skillFilter, selectedCollege, collegeScope, myCollegeNorm, hasRealCollege, search, sortByMatch, editSkills, editCollege, user.college])

  const filteredTeammates = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = contacts.filter((t) => {
      // Enforce College-Only privacy on student profiles
      if (t.visibility === 'college_only' && !isSameCollege(t.college)) {
        return false
      }
      const matchSkill = skillFilter === 'All' || t.skills.includes(skillFilter)
      const matchCollegeName = selectedCollege === 'All' || normalizeCollege(t.college) === normalizeCollege(selectedCollege)
      const itemHasCollege = isRealCollegeName(t.college)
      const same = isSameCollege(t.college)
      const matchScope =
        collegeScope === 'all' ||
        (collegeScope === 'my_college'
          ? hasRealCollege && same
          : hasRealCollege && itemHasCollege && !same)
      const matchQuery =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.college.toLowerCase().includes(q) ||
        t.skills.some((s) => s.toLowerCase().includes(q))
      return matchSkill && matchCollegeName && matchScope && matchQuery
    })
    if (sortByMatch) {
      return [...list].sort(
        (a, b) =>
          computeTeammateMatch(editSkills, editCollege || user.college, b) -
          computeTeammateMatch(editSkills, editCollege || user.college, a),
      )
    }
    return list
  }, [contacts, skillFilter, selectedCollege, collegeScope, myCollegeNorm, hasRealCollege, search, sortByMatch, editSkills, editCollege, user.college])

  const connectedTeammates = useMemo(
    () => contacts.filter((t) => friendIds.includes(t.id)),
    [contacts, friendIds],
  )
  const sentPendingTeammates = useMemo(
    () => contacts.filter((t) => invitedIds.includes(t.id) && !friendIds.includes(t.id)),
    [contacts, invitedIds, friendIds],
  )

  const matchingRolesCount = useMemo(
    () => visibleProjects.filter((p) => !p.isMine && p.lookingFor.some((s) => user.skills.includes(s))).length,
    [visibleProjects, user.skills],
  )

  const myProjects = useMemo(() => projects.filter((p) => p.isMine), [projects])
  const joinedProjects = useMemo(
    () => projects.filter((p) => !p.isMine && acceptedProjectIds.includes(p.id)),
    [projects, acceptedProjectIds],
  )
  const activeProjectIdsKey = useMemo(
    () => [...myProjects, ...joinedProjects].map((p) => p.id).sort().join('|'),
    [myProjects, joinedProjects],
  )

  // Keep tasksByProject synced for Student Home Dashboard + AI Mentor
  useEffect(() => {
    const activeIds = activeProjectIdsKey ? activeProjectIdsKey.split('|') : []
    if (activeIds.length === 0) return
    let cancelled = false
    // Seed immediately from localStorage cache so dashboard feels instant
    const cached: Record<string, ProjectTaskItem[]> = {}
    for (const pid of activeIds) {
      try {
        const raw = localStorage.getItem(`cb_tasks_${pid}`)
        if (raw) cached[pid] = JSON.parse(raw) as ProjectTaskItem[]
      } catch {
        /* ignore */
      }
    }
    if (Object.keys(cached).length > 0) {
      setTasksByProject((prev) => ({ ...cached, ...prev }))
    }
    if (!isLiveDb || !supabaseUserId) return
    void Promise.all(
      activeIds.map(async (pid) => {
        const list = await dbFetchProjectTasks(pid)
        return [pid, list] as const
      }),
    ).then((pairs) => {
      if (cancelled) return
      setTasksByProject((prev) => {
        const next = { ...prev }
        for (const [pid, list] of pairs) {
          if (list !== null) next[pid] = list
        }
        return next
      })
    })
    return () => {
      cancelled = true
    }
  }, [activeProjectIdsKey, isLiveDb, supabaseUserId, workspaceProject])
  const requestedProjects = useMemo(
    () => projects.filter((p) => requestedIds.includes(p.id) && !acceptedProjectIds.includes(p.id)),
    [projects, requestedIds, acceptedProjectIds],
  )
  const totalUnread = useMemo(() => groups.reduce((acc, g) => acc + g.unread, 0), [groups])

  const notifications = useMemo(() => {
    const items: { id: string; title: string; subtitle: string; target: DashboardTab; groupId?: string; projectId?: string }[] = []
    for (const r of incomingRequests.filter((x) => x.status === 'pending')) {
      const proj = projects.find((p) => p.id === r.projectId)
      items.push({
        id: `req-${r.id}`,
        title: `${r.applicantName} requested to join`,
        subtitle: proj ? proj.title : 'Your project',
        target: 'teams',
      })
    }
    for (const pid of acceptedProjectIds) {
      const proj = projects.find((p) => p.id === pid)
      if (proj) {
        items.push({
          id: `acc-${pid}`,
          title: `You were accepted into ${proj.title}`,
          subtitle: 'Open Team Workspace or Group Chat',
          target: 'teams',
          projectId: pid,
        })
      }
    }
    for (const f of incomingFriends) {
      items.push({
        id: `fr-${f.id}`,
        title: `${f.name} sent you a friend request`,
        subtitle: f.college,
        target: 'teammates',
      })
    }
    for (const inv of incomingProjectInvites) {
      items.push({
        id: `pinv-${inv.id}`,
        title: `${inv.fromName} invited you to ${inv.projectTitle}`,
        subtitle: inv.projectCollege || 'Open My Teams to respond',
        target: 'teams',
      })
    }
    for (const g of groups.filter((x) => x.unread > 0)) {
      items.push({
        id: `msg-${g.id}`,
        title: `${g.unread} new message${g.unread > 1 ? 's' : ''} in ${g.name}`,
        subtitle: g.subtitle || 'Group Chat',
        target: 'messages',
        groupId: g.id,
      })
    }
    return items
  }, [incomingRequests, acceptedProjectIds, incomingFriends, incomingProjectInvites, projects, groups])

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !seenNotifIds.includes(n.id)).length,
    [notifications, seenNotifIds],
  )

  const markNotifSeen = (id: string) => {
    setSeenNotifIds((prev) => {
      if (prev.includes(id)) return prev
      const next = [...prev, id]
      try {
        localStorage.setItem('cb_seen_notifs_v1', JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }

  const markAllNotifsSeen = () => {
    const next = Array.from(new Set([...seenNotifIds, ...notifications.map((n) => n.id)]))
    setSeenNotifIds(next)
    try {
      localStorage.setItem('cb_seen_notifs_v1', JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return
    setUploadingAvatar(true)
    const { url, mode, error } = await uploadCampusImage('avatars', file, supabaseUserId)
    setUploadingAvatar(false)
    if (error || !url) {
      notify(error || 'Could not upload photo')
      return
    }
    onUpdateUser({ ...user, photo: url })
    if (supabaseUserId) {
      const saved = await dbUpsertProfile({
        id: supabaseUserId,
        email: user.email,
        name: user.name,
        username: user.username,
        college: editCollege.trim() || user.college,
        skills: editSkills,
        bio: editBio.trim(),
        github_url: editGithub.trim(),
        linkedin_url: editLinkedin.trim(),
        portfolio_url: editPortfolio.trim(),
        year_branch: editYearBranch.trim(),
        availability: editAvailability,
        avatar_url: url,
      })
      notify(saved ? 'Profile photo updated & saved!' : 'Photo updated locally (could not sync to Supabase)')
      return
    }
    notify(mode === 'storage' ? 'Profile photo uploaded!' : 'Profile photo updated!')
  }

  const handleCoverUpload = async (file: File | undefined) => {
    if (!file) return
    setUploadingCover(true)
    const { url, mode, error } = await uploadCampusImage('project-covers', file, supabaseUserId)
    setUploadingCover(false)
    if (error || !url) {
      notify(error || 'Could not upload cover image')
      return
    }
    setIdeaCoverUrl(url)
    notify(mode === 'storage' ? 'Cover image uploaded!' : 'Cover image attached!')
  }

  const selectGroup = (id: string) => {
    setActiveGroupId(id)
    setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, unread: 0 } : g)))
  }

  const updateGroup = (groupId: string, updater: (g: ChatGroup) => ChatGroup) => {
    setGroups((prev) => prev.map((g) => (g.id === groupId ? updater(g) : g)))
  }

  const sendMessageToGroup = (groupId: string, msg: ChatMessage) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
            ...g,
            unread: tab === 'messages' && activeGroupId === groupId ? 0 : g.unread + (msg.isMe ? 0 : 1),
            messages: g.messages.some((m) => m.id === msg.id) ? g.messages : [...g.messages, msg],
          }
          : g,
      ),
    )
    if (isLiveDb && supabaseUserId) {
      void (async () => {
        const first = await dbSendMessage(groupId, msg, supabaseUserId)
        if (first.ok) return

        // Auto-repair: ensure conversation & both members exist, then retry ONCE
        const grp = groupsRef.current.find((g) => g.id === groupId)
        if (grp) {
          const uuidLike = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
          const memberIds = [
            { userId: supabaseUserId, role: 'Member', isAdmin: true },
            ...grp.members
              .filter((m) => m.id && m.id !== supabaseUserId && uuidLike.test(m.id))
              .map((m) => ({ userId: m.id!, role: m.role || 'Member', isAdmin: false })),
          ]
          await dbCreateConversation({
            id: grp.id,
            name: grp.name,
            subtitle: grp.subtitle,
            description: grp.description,
            avatar: grp.avatar,
            isDirect: grp.isDirect,
            createdBy: supabaseUserId,
            memberIds,
          })
          const retry = await dbSendMessage(groupId, msg, supabaseUserId)
          if (retry.ok) return
          notify(`Could not send message: ${retry.error || 'please try again'}`)
          return
        }
        notify(`Could not send message: ${first.error || 'please try again'}`)
      })()
    }
  }

  const handlePersistMessagePatch = (
    msgId: string,
    patch: { reactions?: Record<string, string[]>; deleted?: boolean; text?: string },
  ) => {
    if (isLiveDb && supabaseUserId) {
      void dbUpdateMessage(msgId, patch)
    }
  }

  const handleCreateGroup = (group: ChatGroup) => {
    setGroups((prev) => [group, ...prev])
    if (isLiveDb && supabaseUserId) {
      const uuidLike = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      const memberIds = [
        { userId: supabaseUserId, role: 'Admin', isAdmin: true },
        ...group.members
          .filter((m) => m.id && m.id !== supabaseUserId && uuidLike.test(m.id))
          .map((m) => ({ userId: m.id!, role: m.role || 'Member', isAdmin: false })),
      ]
      void dbCreateConversation({
        id: group.id,
        name: group.name,
        subtitle: group.subtitle,
        description: group.description,
        avatar: group.avatar,
        isDirect: group.isDirect,
        createdBy: supabaseUserId,
        memberIds,
      })
    }
  }

  const respondToJoinRequest = async (req: IncomingJoinRequest, status: 'accepted' | 'declined') => {
    setIncomingRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, status } : r)))
    if (supabaseUserId && isLiveDb) {
      await dbRespondToRequest(req.id, status)
    }
    if (status === 'accepted') {
      const proj = projects.find((p) => p.id === req.projectId)
      if (proj) {
        const nextCount = Math.min(proj.maxMembers, proj.membersCount + 1)
        setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, membersCount: nextCount } : p)))
        if (supabaseUserId && isLiveDb) {
          void dbUpdateProjectMembersCount(proj.id, nextCount)
          // Ensure project conversation EXISTS in Supabase BEFORE adding accepted teammate!
          const created = await dbCreateConversation({
            id: proj.id,
            projectId: proj.id,
            name: proj.title,
            subtitle: `${proj.college} · Team chat`,
            description: proj.summary,
            avatar: proj.image,
            isDirect: false,
            createdBy: supabaseUserId,
            memberIds: [
              { userId: supabaseUserId, role: 'Admin', isAdmin: true },
              { userId: req.userId, role: req.applicantSkills[0] || 'Member', isAdmin: false },
            ],
          })
          if (!created) {
            await dbAddMemberToConversation(proj.id, req.userId, req.applicantSkills[0] || 'Member')
          } else {
            await dbAddMemberToConversation(proj.id, req.userId, req.applicantSkills[0] || 'Member')
          }
          // Send a real system message so both accounts see the chat immediately
          await dbSendMessage(
            proj.id,
            {
              id: `sys-${Date.now()}`,
              senderName: 'System',
              senderCollege: '',
              senderAvatar: null,
              text: `${req.applicantName} joined ${proj.title}! Say hello 👋`,
              time: 'Now',
              system: true,
            },
            supabaseUserId,
          )
          const refreshed = await dbFetchConversations(supabaseUserId, PROJECT_COVERS)
          if (refreshed !== null) setGroups(refreshed)
        }
      }
      notify(`${req.applicantName} joined your team!`)
    } else {
      notify(`Request from ${req.applicantName} declined`)
    }
  }

  const openProjectChat = (project: ProjectItem) => {
    const existing = groups.find((g) => g.id === project.id)
    if (existing) {
      selectGroup(existing.id)
    } else {
      const created: ChatGroup = {
        id: project.id,
        name: project.title,
        subtitle: `${project.college} · Team chat`,
        avatar: project.image,
        unread: 0,
        members: [
          { id: supabaseUserId ?? 'me', name: user.name, college: user.college || 'Student', role: 'You', avatar: user.photo, online: true },
          ...(project.isMine
            ? []
            : [{ name: project.ownerName, college: project.college, role: 'Lead', avatar: project.ownerAvatar, online: true }]),
        ],
        messages: [],
      }
      handleCreateGroup(created)
      setActiveGroupId(created.id)
    }
    // Sync any already-accepted teammates into the Supabase conversation so older chats work too
    if (isLiveDb && supabaseUserId && project.isMine) {
      const acceptedForProject = incomingRequests.filter((r) => r.projectId === project.id && r.status === 'accepted')
      if (acceptedForProject.length > 0) {
        void (async () => {
          await dbCreateConversation({
            id: project.id,
            projectId: project.id,
            name: project.title,
            subtitle: `${project.college} · Team chat`,
            description: project.summary,
            avatar: project.image,
            isDirect: false,
            createdBy: supabaseUserId,
            memberIds: [
              { userId: supabaseUserId, role: 'Admin', isAdmin: true },
              ...acceptedForProject.map((r) => ({ userId: r.userId, role: r.applicantSkills[0] || 'Member', isAdmin: false })),
            ],
          })
          for (const r of acceptedForProject) {
            await dbAddMemberToConversation(project.id, r.userId, r.applicantSkills[0] || 'Member')
          }
          const refreshed = await dbFetchConversations(supabaseUserId, PROJECT_COVERS)
          if (refreshed !== null) setGroups(refreshed)
        })()
      }
    }
    setTab('messages')
  }

  const toggleRequestJoin = (project: ProjectItem) => {
    if (requestedIds.includes(project.id)) {
      setRequestedIds((ids) => ids.filter((id) => id !== project.id))
      if (supabaseUserId) void dbWithdrawJoinRequest(project.id, supabaseUserId)
      notify(`Request withdrawn from "${project.title}"`)
      return
    }
    setRequestedIds((ids) => [...ids, project.id])
    if (supabaseUserId) {
      void dbRequestJoinProject(project.id, supabaseUserId, joinNote.trim()).then(({ ok, error }) => {
        if (!ok) {
          setRequestedIds((ids) => ids.filter((id) => id !== project.id))
          notify(`Could not send join request: ${error || 'please try again'}`)
        }
      })
    }
    notify(`Join request sent to ${project.ownerName} (${project.college})`)
    setJoinNote('')
    setSelectedProject(null)
  }

  const toggleInvite = (id: string, name: string) => {
    if (invitedIds.includes(id)) {
      setInvitedIds((list) => list.filter((x) => x !== id))
      if (supabaseUserId) void dbRemoveTeamInvite(supabaseUserId, id)
      notify(`Friend request cancelled for ${name}`)
    } else {
      setInvitedIds((list) => [...list, id])
      if (supabaseUserId) {
        void dbSendTeamInvite(supabaseUserId, id, name).then((ok) => {
          if (!ok) {
            setInvitedIds((list) => list.filter((x) => x !== id))
            notify(`Could not send friend request to ${name}. Please try again.`)
          }
        })
      }
      notify(`Friend request sent to ${name}!`)
    }
  }

  const respondToFriend = async (req: FriendRequestItem, status: 'accepted' | 'declined') => {
    setIncomingFriends((prev) => prev.filter((r) => r.id !== req.id))
    if (supabaseUserId && isLiveDb) {
      await dbRespondToFriendRequest(req.id, status)
    }
    if (status === 'accepted') {
      setFriendIds((prev) => (prev.includes(req.fromUserId) ? prev : [...prev, req.fromUserId]))
      notify(`You and ${req.name} are now friends!`)
    } else {
      notify(`Friend request from ${req.name} declined`)
    }
  }

  const handleSendProjectInvite = async (project: ProjectItem, student: TeammateItem, note: string): Promise<boolean> => {
    const key = `${project.id}:${student.id}`
    if (!supabaseUserId || !isLiveDb) {
      setSentProjectInviteKeys((prev) => (prev.includes(key) ? prev : [...prev, key]))
      notify(`Invitation sent to ${student.name}!`)
      return true
    }
    const { ok, error } = await dbSendProjectInvitation(project.id, supabaseUserId, student.id, note)
    if (!ok) {
      notify(error || 'Could not send project invitation. Run supabase/project-invitations.sql once.')
      return false
    }
    setSentProjectInviteKeys((prev) => (prev.includes(key) ? prev : [...prev, key]))
    notify(`Invited ${student.name} to ${project.title}!`)
    return true
  }

  const handleRespondProjectInvite = async (inv: ProjectInvitationItem, status: 'accepted' | 'declined') => {
    setIncomingProjectInvites((prev) => prev.filter((x) => x.id !== inv.id))
    if (supabaseUserId && isLiveDb) {
      const ok = await dbRespondToProjectInvitation(inv.id, status, inv.projectId, supabaseUserId)
      if (!ok) {
        setIncomingProjectInvites((prev) => [inv, ...prev])
        notify('Could not update invitation. Please try again.')
        return
      }
      if (status === 'accepted') {
        setAcceptedProjectIds((prev) => (prev.includes(inv.projectId) ? prev : [...prev, inv.projectId]))
        const refreshed = await dbFetchConversations(supabaseUserId, PROJECT_COVERS)
        if (refreshed !== null) setGroups(refreshed)
        notify(`You joined ${inv.projectTitle}! Open Workspace or Group Chat.`)
        return
      }
    }
    notify(status === 'accepted' ? `You joined ${inv.projectTitle}!` : `Invitation declined`)
  }

  const handleCreateHackathon = async (
    item: Omit<HackathonItem, 'id' | 'createdAt' | 'isMine'>,
  ): Promise<boolean> => {
    if (!supabaseUserId || !isLiveDb) {
      const local: HackathonItem = {
        ...item,
        id: `hack-${Date.now()}`,
        createdAt: new Date().toISOString(),
        isMine: true,
      }
      setHackathons((prev) => [local, ...prev])
      notify(`"${item.title}" posted!`)
      return true
    }
    const res = await dbCreateHackathon(item, supabaseUserId)
    if (!res.ok || !res.id) {
      notify(res.error || 'Could not post hackathon. Please try again.')
      return false
    }
    setHackathons((prev) => [
      { ...item, id: res.id!, createdAt: new Date().toISOString(), isMine: true },
      ...prev,
    ])
    notify(`"${item.title}" is now live!`)
    return true
  }

  const handleToggleHackathon = (hackathonId: string) => {
    const isJoined = registeredHackIds.includes(hackathonId)
    const nextRegister = !isJoined
    setRegisteredHackIds((prev) =>
      nextRegister ? [...prev, hackathonId] : prev.filter((id) => id !== hackathonId),
    )
    setHackRegCounts((prev) => ({
      ...prev,
      [hackathonId]: Math.max(0, (prev[hackathonId] ?? 0) + (nextRegister ? 1 : -1)),
    }))
    if (supabaseUserId && isLiveDb) {
      void dbToggleHackathonRegistration(hackathonId, supabaseUserId, nextRegister).then(({ ok, error }) => {
        if (!ok) {
          setRegisteredHackIds((prev) =>
            isJoined ? [...prev, hackathonId] : prev.filter((id) => id !== hackathonId),
          )
          setHackRegCounts((prev) => ({
            ...prev,
            [hackathonId]: Math.max(0, (prev[hackathonId] ?? 0) + (nextRegister ? -1 : 1)),
          }))
          notify(`Could not update hackathon status: ${error || 'please try again'}`)
        }
      })
    }
    notify(nextRegister ? 'Joined hackathon! Click Find Team to collaborate.' : 'Removed from joined hackathons')
  }

  const startFriendChat = async (friend: TeammateItem) => {
    const dmId = `dm-${[supabaseUserId ?? 'me', friend.id].sort().join('-')}`
    const existing = groups.find((g) => g.id === dmId || (g.isDirect && g.members.some((m) => m.id === friend.id)))
    if (existing) {
      selectGroup(existing.id)
      setTab('messages')
      if (isLiveDb && supabaseUserId) {
        await dbAddMemberToConversation(existing.id, friend.id, friend.skills[0] || 'Friend')
      }
      return
    }
    const dm: ChatGroup = {
      id: dmId,
      name: friend.name,
      subtitle: `${friend.college} · Direct Message`,
      avatar: friend.avatar || PROJECT_COVERS[0]!,
      unread: 0,
      isDirect: true,
      members: [
        { id: supabaseUserId ?? 'me', name: user.name, college: user.college || 'Student', role: 'You', avatar: user.photo, online: true },
        { id: friend.id, name: friend.name, college: friend.college, role: friend.skills[0] || 'Friend', avatar: friend.avatar || null, online: true },
      ],
      messages: [],
    }
    setGroups((prev) => (prev.some((g) => g.id === dmId) ? prev : [dm, ...prev]))
    setActiveGroupId(dmId)
    setTab('messages')
    if (isLiveDb && supabaseUserId) {
      await dbCreateConversation({
        id: dmId,
        name: dm.name,
        subtitle: dm.subtitle,
        avatar: dm.avatar,
        isDirect: true,
        createdBy: supabaseUserId,
        memberIds: [
          { userId: supabaseUserId, role: 'Member', isAdmin: true },
          { userId: friend.id, role: friend.skills[0] || 'Friend', isAdmin: false },
        ],
      })
      await dbAddMemberToConversation(dmId, friend.id, friend.skills[0] || 'Friend')
      const refreshed = await dbFetchConversations(supabaseUserId, PROJECT_COVERS)
      if (refreshed !== null) setGroups(refreshed)
    }
  }

  const submitIdea = () => {
    const nextErrors: { title?: string; summary?: string } = {}
    if (ideaTitle.trim().length < 3) {
      nextErrors.title = 'Please enter a project title (at least 3 characters).'
    }
    if (ideaSummary.trim().length < 8) {
      nextErrors.summary = 'Please write a brief pitch (at least 8 characters).'
    }
    if (nextErrors.title || nextErrors.summary) {
      setIdeaErrors(nextErrors)
      if (nextErrors.title) {
        ideaTitleRef.current?.focus()
        ideaTitleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else {
        ideaSummaryRef.current?.focus()
        ideaSummaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      return
    }
    setIdeaErrors({})
    const neededCount = Math.max(1, ideaMax - 1)
    const teamSlots = Array.from({ length: neededCount }, (_, i) => {
      const picked = slotSkills[i] ?? 'Backend'
      const resolved = picked === 'Other' ? (customSlotSkills[i]?.trim() || 'Other') : picked
      return {
        label: `Student ${i + 1}`,
        skill: resolved,
      }
    })
    const uniqueSkills = Array.from(new Set(teamSlots.map((s) => s.skill)))
    const nextId = `custom-${Date.now()}`
    let coverHash = 0
    for (let i = 0; i < nextId.length; i++) coverHash = (coverHash * 31 + nextId.charCodeAt(i)) >>> 0
    const nextProject: ProjectItem = {
      id: nextId,
      title: ideaTitle.trim(),
      summary: ideaSummary.trim(),
      description: ideaSummary.trim(),
      image: ideaCoverUrl || PROJECT_COVERS[coverHash % PROJECT_COVERS.length]!,
      college: formatCollegeName(editCollege || user.college) || 'Your College',
      ownerName: user.name,
      ownerHandle: user.username,
      ownerAvatar: user.photo,
      ownerSkills: user.skills,
      lookingFor: uniqueSkills,
      teamSlots,
      membersCount: 1,
      maxMembers: ideaMax,
      stage: 'Idea',
      timeline: '4–6 weeks',
      isMine: true,
      category: ideaCategory,
      visibility: ideaVisibility,
    }
    setProjects((prev) => [nextProject, ...prev])
    if (supabaseUserId) {
      void dbCreateProject(nextProject, supabaseUserId).then(async (saved) => {
        if (saved) {
          await dbCreateConversation({
            id: nextProject.id,
            projectId: nextProject.id,
            name: nextProject.title,
            subtitle: `${nextProject.college} · Team chat`,
            description: nextProject.summary,
            avatar: nextProject.image,
            isDirect: false,
            createdBy: supabaseUserId,
            memberIds: [{ userId: supabaseUserId, role: 'Admin', isAdmin: true }],
          })
          notify(`"${nextProject.title}" saved to Supabase!`)
        }
      })
    }
    setGroups((prev) => [
      {
        id: nextProject.id,
        name: nextProject.title,
        subtitle: `${nextProject.college} · 1 member`,
        avatar: nextProject.image,
        unread: 0,
        members: [{ name: user.name, college: user.college || 'Your College', role: 'Admin', avatar: user.photo, online: true }],
        messages: [],
      },
      ...prev,
    ])
    setActiveGroupId(nextProject.id)
    setIdeaTitle('')
    setIdeaSummary('')
    setIdeaCoverUrl('')
    setIdeaMax(4)
    setIdeaCategory('Project')
    setIdeaVisibility('public')
    setSlotSkills(['Backend', 'UI/UX', 'AI / ML', 'App Dev', 'DevOps'])
    setCustomSlotSkills(['', '', '', '', ''])
    setShowPostModal(false)
    setTab('teams')
    notify(`"${nextProject.title}" is now live across colleges!`)
  }

  const saveProfile = () => {
    const nextCollege = editCollege.trim() || user.college
    onUpdateUser({ ...user, college: nextCollege, skills: editSkills })
    try {
      localStorage.setItem(
        `cb_profile_extra_v1_${user.email}`,
        JSON.stringify({
          linkedin: editLinkedin.trim(),
          portfolio: editPortfolio.trim(),
          yearBranch: editYearBranch.trim(),
          availability: editAvailability,
        }),
      )
    } catch {
      /* ignore */
    }
    if (supabaseUserId) {
      void dbUpsertProfile({
        id: supabaseUserId,
        email: user.email,
        name: user.name,
        username: user.username,
        college: nextCollege,
        skills: editSkills,
        bio: editBio.trim(),
        github_url: editGithub.trim(),
        linkedin_url: editLinkedin.trim(),
        portfolio_url: editPortfolio.trim(),
        year_branch: editYearBranch.trim(),
        availability: editAvailability,
        visibility: editVisibility,
        member_role: editMemberRole,
        avatar_url: user.photo,
      }).then((saved) => {
        notify(saved ? 'Profile saved to Supabase!' : 'Profile updated locally')
      })
      return
    }
    notify('Profile updated')
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE' || deletingAccount) return
    setDeletingAccount(true)
    if (isSupabaseConfigured() && supabaseUserId) {
      const res = await supabaseDeleteOwnAccount()
      if (!res.ok) {
        setDeletingAccount(false)
        notify(`Could not delete account: ${res.error || 'please try again'}`)
        return
      }
    }
    try {
      const raw = localStorage.getItem('cb_local_accounts_v1')
      if (raw) {
        const list = (JSON.parse(raw) as { email: string }[]).filter(
          (a) => a.email.toLowerCase() !== user.email.toLowerCase(),
        )
        localStorage.setItem('cb_local_accounts_v1', JSON.stringify(list))
      }
    } catch {
      /* ignore */
    }
    setDeletingAccount(false)
    setShowDeleteModal(false)
    setDeleteConfirmText('')
    onLogout()
  }

  const headers: Record<DashboardTab, [string, string]> = {
    home: [`Welcome back, ${user.name.trim().split(/\s+/)[0] || 'Builder'}`, 'Track your project progress, pending tasks, deadlines, team workload, and ask your AI Mentor.'],
    discover: ['Discover Projects', 'Find open student ideas matching your skills across colleges.'],
    teammates: ['Find Teammates', 'Connect with verified builders for your project or next hackathon.'],
    teams: ['My Teams', 'Manage your posted project ideas and pending join requests.'],
    messages: ['Group Chats', 'Collaborate in real time with your cross-college project teams.'],
    hackathons: ['Opportunities & Hackathons', 'Discover hackathons, internships, workshops, and form winning cross-college teams.'],
    community: ['Community & Leaderboard', 'Ask doubts, share resources, upvote posts, and climb the campus builder rankings.'],
    profile: ['Your Profile', 'Keep your college and skills up to date for better team matches.'],
    admin: ['Admin Panel', 'Monitor students, projects, requests, chats, and workspace activity across CampusBuild.'],
  }

  return (
    <div className="cb-dash">
      {/* Top Navbar */}
      <header className="cb-navbar">
        {/* Left: Brand */}
        <button
          type="button"
          className="flex items-center shrink-0 cursor-pointer"
          onClick={() => setTab('discover')}
          aria-label="CampusBuild home"
        >
          <div className="hidden sm:block">
            <Logo />
          </div>
          <div className="sm:hidden">
            <LogoMark size={30} />
          </div>
        </button>

        {/* Center: Rounded pill navigation */}
        <nav className="cb-nav-dock" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id
            return (
              <button
                key={id}
                type="button"
                className="cb-top-tab"
                data-active={active ? '' : undefined}
                onClick={() => {
                  setTab(id)
                  setShowProfileMenu(false)
                }}
              >
                {active && (
                  <motion.span
                    layoutId="cb-top-pill"
                    className="cb-top-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <Icon size={15} />
                <span className="hidden lg:inline">{label}</span>
                {id === 'teams' && (myProjects.length + requestedIds.length) > 0 && (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10.5px] font-bold leading-none"
                    style={{ background: 'rgba(37,99,235,0.12)', color: '#2563EB' }}
                  >
                    {myProjects.length + requestedIds.length}
                  </span>
                )}
                {id === 'messages' && totalUnread > 0 && (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10.5px] font-bold leading-none text-white"
                    style={{ background: '#2563EB' }}
                  >
                    {totalUnread}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* Right: Search + Post Idea + Profile rounded cluster */}
        <div className="cb-nav-actions">
          <label className="cb-search">
            <SearchIcon size={15} />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                if (tab !== 'discover' && tab !== 'teammates') setTab('discover')
              }}
              placeholder="Search…"
            />
            {search && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault()
                  setSearch('')
                }}
                className="grid size-5 place-items-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer shrink-0"
                aria-label="Clear search"
              >
                <XIcon size={12} />
              </button>
            )}
          </label>

          <button
            type="button"
            className="cb-btn-primary shrink-0"
            style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
            onClick={() => {
              setIdeaErrors({})
              setShowPostModal(true)
            }}
          >
            <PlusIcon size={14} />
            <span>Post Idea</span>
          </button>

          {/* Live Notifications Bell */}
          <div className="relative" data-nav-popup>
            <button
              type="button"
              className="grid size-9 place-items-center rounded-full border bg-white cursor-pointer hover:bg-slate-50 transition relative"
              style={{ borderColor: 'var(--cb-line)', color: 'var(--cb-ink-2)' }}
              onClick={() => {
                setShowNotifMenu((s) => !s)
                setShowProfileMenu(false)
              }}
              aria-label="Notifications"
            >
              <BellIcon size={16} />
              {unreadNotifCount > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold text-white grid place-items-center"
                  style={{ background: '#EF4444' }}
                >
                  {unreadNotifCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {showNotifMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                  className="cb-profile-menu !fixed !left-3 !right-3 !top-[74px] !w-auto sm:!absolute sm:!left-auto sm:!right-0 sm:!top-[calc(100%+10px)] sm:!w-[290px]"
                >
                  <div className="px-3 py-2 border-b mb-1 flex items-center justify-between" style={{ borderColor: 'var(--cb-line)' }}>
                    <span className="text-[13px] font-semibold">Notifications</span>
                    {unreadNotifCount > 0 ? (
                      <button
                        type="button"
                        className="text-[11px] font-semibold text-[#2563EB] cursor-pointer hover:underline"
                        onClick={markAllNotifsSeen}
                      >
                        Mark all read
                      </button>
                    ) : (
                      <span className="text-[11px] font-medium" style={{ color: 'var(--cb-ink-3)' }}>
                        All read
                      </span>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="px-3 py-5 text-center text-[12.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                      All caught up! Join requests and messages will appear here.
                    </div>
                  ) : (
                    <div className="max-h-[260px] overflow-y-auto space-y-1">
                      {notifications.map((n) => {
                        const isUnread = !seenNotifIds.includes(n.id)
                        return (
                          <button
                            key={n.id}
                            type="button"
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 transition cursor-pointer flex items-start gap-2.5"
                            style={{ background: isUnread ? 'rgba(37,99,235,0.06)' : 'transparent' }}
                            onClick={(e) => {
                              e.stopPropagation()
                              markNotifSeen(n.id)
                              openNotification({ target: n.target, groupId: n.groupId, projectId: n.projectId })
                            }}
                          >
                            <span
                              className="mt-1.5 size-2 rounded-full shrink-0"
                              style={{ background: isUnread ? '#2563EB' : 'transparent' }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[12.5px] font-semibold truncate">{n.title}</div>
                              <div className="text-[11.5px] truncate" style={{ color: 'var(--cb-ink-3)' }}>
                                {n.subtitle}
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="relative" data-nav-popup>
            <button
              type="button"
              className="cb-profile-pill"
              onClick={() => {
                setShowProfileMenu((s) => !s)
                setShowNotifMenu(false)
              }}
              aria-label="Profile menu"
            >
              <Avatar src={user.photo} name={user.name} size={30} />
              <span className="hidden 2xl:inline max-w-[96px] truncate">
                {user.name.split(' ')[0]}
              </span>
            </button>

            <AnimatePresence>
              {showProfileMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                  className="cb-profile-menu"
                >
                  <div className="px-3 py-2 border-b mb-1" style={{ borderColor: 'var(--cb-line)' }}>
                    <div className="text-[13px] font-semibold truncate">{user.name}</div>
                    <div className="text-[11.5px] truncate" style={{ color: 'var(--cb-ink-3)' }}>
                      {user.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium hover:bg-slate-100 cursor-pointer"
                    onClick={() => {
                      setTab('hackathons')
                      setShowProfileMenu(false)
                    }}
                  >
                    <TrophyIcon size={15} /> Hackathons &amp; Events
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium hover:bg-slate-100 cursor-pointer"
                    onClick={() => {
                      setTab('community')
                      setShowProfileMenu(false)
                    }}
                  >
                    <MessageIcon size={15} /> Forum &amp; Leaderboard
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium hover:bg-slate-100 cursor-pointer"
                    onClick={() => {
                      setTab('profile')
                      setShowProfileMenu(false)
                    }}
                  >
                    <UserIcon size={15} /> Profile &amp; Achievements
                  </button>
                  {isAdminEmail(user.email) && (
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-semibold text-[#1D4ED8] hover:bg-blue-50 cursor-pointer"
                      onClick={() => {
                        setTab('admin')
                        setShowProfileMenu(false)
                      }}
                    >
                      <LayersIcon size={15} /> Admin Panel
                    </button>
                  )}
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                    onClick={() => {
                      setShowProfileMenu(false)
                      onLogout()
                    }}
                  >
                    <LogOutIcon size={15} /> Log out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="cb-main" onClick={() => showProfileMenu && setShowProfileMenu(false)}>
        {tab === 'messages' ? (
          <GroupChat
            user={user}
            userId={supabaseUserId}
            contacts={contacts}
            groups={groups}
            activeGroupId={activeGroupId}
            focusChatTick={chatFocusTick}
            onSelectGroup={selectGroup}
            onSendMessage={sendMessageToGroup}
            onUpdateGroup={updateGroup}
            onCreateGroup={handleCreateGroup}
            onAddContact={(c) => setContacts((prev) => [c, ...prev])}
            onPersistMessagePatch={handlePersistMessagePatch}
            onNotify={notify}
          />
        ) : (
          <div ref={scrollRef} className="cb-scroll">
            <div className="mx-auto max-w-[1160px] mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="su-display text-[22px] sm:text-[24px] font-bold tracking-[-0.025em]">{headers[tab][0]}</h1>
                <p className="mt-0.5 text-[13px] sm:text-[13.5px]" style={{ color: 'var(--cb-ink-2)' }}>
                  {headers[tab][1]}
                </p>
              </div>
              {tab === 'discover' && (
                <button
                  type="button"
                  className="cb-btn-primary shrink-0"
                  style={{ height: 36, padding: '0 14px', fontSize: 13 }}
                  onClick={() => {
                    setIdeaErrors({})
                    setShowPostModal(true)
                  }}
                >
                  <PlusIcon size={14} /> Post Idea
                </button>
              )}
              {(tab === 'discover' || tab === 'teammates') && (
                <label className="cb-search cb-search-mobile mt-1" style={{ width: '100%' }}>
                  <SearchIcon size={15} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tab === 'discover' ? 'Search projects, colleges…' : 'Search students, skills…'}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        setSearch('')
                      }}
                      className="grid size-5 place-items-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer shrink-0"
                      aria-label="Clear search"
                    >
                      <XIcon size={12} />
                    </button>
                  )}
                </label>
              )}
            </div>
            <AnimatePresence mode="wait">
              {tab === 'home' && (
                <motion.div
                  key="home"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <StudentHomeDashboard
                    userName={user.name}
                    myProjects={myProjects}
                    joinedProjects={joinedProjects}
                    tasksByProject={tasksByProject}
                    joinedHackathons={hackathons.filter((h) => registeredHackIds.includes(h.id))}
                    pendingJoinCount={incomingRequests.filter((r) => r.status === 'pending').length}
                    pendingFriendCount={incomingFriends.length}
                    pendingProjectInviteCount={incomingProjectInvites.length}
                    unreadMessagesCount={totalUnread}
                    onOpenWorkspace={(p) => setWorkspaceProject(p)}
                    onOpenChat={(p) => openProjectChat(p)}
                    onPostIdea={() => setShowPostModal(true)}
                    onGoToTab={(target) => setTab(target)}
                  />
                </motion.div>
              )}

              {tab === 'discover' && (
                <motion.div
                  key="discover"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="mx-auto max-w-[1160px]"
                >
                  {/* Stats */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                    {[
                      { label: 'Active Projects', value: String(visibleProjects.length) },
                      { label: 'Matching Your Skills', value: String(matchingRolesCount), accent: true },
                      { label: 'Active Colleges', value: String(allColleges.length) },
                      { label: 'My Connections', value: String(friendIds.length) },
                    ].map((s) => (
                      <div key={s.label} className="cb-stat-card">
                        <div className="text-[12px] font-medium" style={{ color: 'var(--cb-ink-3)' }}>
                          {s.label}
                        </div>
                        <div
                          className="su-display mt-1 text-[24px] font-bold"
                          style={{ color: s.accent ? 'var(--cb-accent)' : 'var(--cb-ink)' }}
                        >
                          {s.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Campus Network / Cross-College Filter */}
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border" style={{ borderColor: 'var(--cb-line)' }}>
                      {([
                        { id: 'all', label: 'All Colleges' },
                        { id: 'my_college', label: 'My College' },
                        { id: 'cross_college', label: 'Cross-College' },
                      ] as const).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className="px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold cursor-pointer transition"
                          style={
                            collegeScope === opt.id
                              ? { background: '#2563EB', color: '#fff' }
                              : { color: 'var(--cb-ink-2)' }
                          }
                          onClick={() => setCollegeScope(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {allColleges.length > 0 && (
                      <select
                        className="cb-input"
                        style={{ width: 'auto', minWidth: 185, height: 38, padding: '0 12px', fontSize: 13, borderRadius: 999 }}
                        value={selectedCollege}
                        onChange={(e) => setSelectedCollege(e.target.value)}
                        aria-label="Filter by college"
                      >
                        <option value="All">All Colleges ({allColleges.length})</option>
                        {allColleges.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Category + Best Match Sort */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['All', ...PROJECT_CATEGORIES] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          className="cb-chip"
                          data-on={categoryFilter === cat ? '' : undefined}
                          onClick={() => setCategoryFilter(cat)}
                        >
                          {cat === 'Startup' ? '🚀 Startup' : cat === 'Research' ? '🔬 Research' : cat === 'Hackathon' ? '🏆 Hackathon' : cat}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="cb-chip"
                      data-on={sortByMatch ? '' : undefined}
                      onClick={() => setSortByMatch((v) => !v)}
                    >
                      ✨ Best Match
                    </button>
                  </div>

                  {/* Skill filters (Expanded Marketplace) */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-5 cb-no-scrollbar">
                    {['All', ...MARKETPLACE_SKILLS].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="cb-chip shrink-0"
                        data-on={skillFilter === s ? '' : undefined}
                        onClick={() => setSkillFilter(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  {/* Project cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {filteredProjects.map((project) => {
                      const requested = requestedIds.includes(project.id)
                      return (
                        <div key={project.id} className="cb-card flex flex-col">
                          <div className="cb-card-media cursor-pointer" onClick={() => setSelectedProject(project)}>
                            <img
                              src={project.image}
                              alt={project.title}
                              className="cb-card-img"
                              loading="lazy"
                              decoding="async"
                            />
                            <span
                              className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
                              style={{ background: 'rgba(15, 23, 42, 0.78)', backdropFilter: 'blur(6px)' }}
                            >
                              {project.category && project.category !== 'Project' ? `${project.category} · ` : ''}{project.stage}
                            </span>
                            <span
                              className="absolute left-3 bottom-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-sm"
                              style={{ background: 'rgba(37,99,235,0.92)', color: '#fff' }}
                            >
                              {computeProjectMatch(editSkills, editCollege || user.college, project)}% Match
                            </span>
                            {project.visibility === 'college_only' && (
                              <span
                                className="absolute right-3 bottom-2.5 rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                                style={{ background: 'rgba(15,23,42,0.82)', color: '#fff' }}
                              >
                                🔒 Campus Only
                              </span>
                            )}
                            <span
                              className="absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm"
                              style={{ background: 'rgba(255,255,255,0.95)', color: '#0f172a' }}
                            >
                              {project.membersCount}/{project.maxMembers} joined
                            </span>
                          </div>

                          <div className="flex flex-1 flex-col p-4 sm:p-5">
                            <div className="flex items-start justify-between gap-2">
                              <h3
                                className="su-display text-[18px] sm:text-[17px] leading-snug font-bold cursor-pointer hover:text-[#2563EB]"
                                style={{ color: '#0f172a' }}
                                onClick={() => setSelectedProject(project)}
                              >
                                {project.title}
                              </h3>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span
                                className="text-[13.5px] sm:text-[12.5px] font-semibold"
                                style={{ color: isRealCollegeName(project.college) ? '#1d4ed8' : 'var(--cb-ink-3)' }}
                              >
                                {displayCollege(project.college)}
                              </span>
                              {hasRealCollege && isRealCollegeName(project.college) && (
                                <span
                                  className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                                  style={
                                    isSameCollege(project.college)
                                      ? { background: 'rgba(22,163,74,0.1)', color: '#15803d' }
                                      : { background: 'rgba(99,102,241,0.1)', color: '#4338ca' }
                                  }
                                >
                                  {isSameCollege(project.college) ? 'Same College' : 'Cross-College'}
                                </span>
                              )}
                            </div>
                            <p
                              className="mt-2.5 line-clamp-3 sm:line-clamp-2 text-[14.5px] sm:text-[13.5px] leading-[1.55]"
                              style={{ color: '#334155' }}
                            >
                              {project.summary}
                            </p>

                            <div className="mt-4">
                              <div className="text-[11px] font-bold uppercase tracking-[0.06em]" style={{ color: '#64748b' }}>
                                Looking for
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {project.lookingFor.map((role) => {
                                  const match = user.skills.includes(role)
                                  return (
                                    <span
                                      key={role}
                                      className="rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold"
                                      style={{
                                        background: match ? 'rgba(37,99,235,0.12)' : 'var(--cb-field)',
                                        color: match ? '#1D4ED8' : 'var(--cb-ink-2)',
                                        border: match ? '1px solid rgba(37,99,235,0.22)' : '1px solid var(--cb-line)',
                                      }}
                                    >
                                      {role}
                                    </span>
                                  )
                                })}
                              </div>
                            </div>

                            <div className="mt-auto flex items-center justify-between gap-3 pt-4 border-t mt-4" style={{ borderColor: 'var(--cb-line)' }}>
                              <div className="flex items-center gap-2 min-w-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleToggleUpvote(project.id)
                                  }}
                                  className="rounded-lg border px-2 py-1 text-[11.5px] font-bold cursor-pointer transition shrink-0"
                                  style={
                                    myUpvotedIds.includes(project.id)
                                      ? { background: 'rgba(37,99,235,0.12)', borderColor: '#2563EB', color: '#1D4ED8' }
                                      : { background: '#fff', borderColor: 'var(--cb-line-2)', color: 'var(--cb-ink-2)' }
                                  }
                                  title="Upvote idea"
                                >
                                  ▲ {upvoteCounts[project.id] ?? 0}
                                </button>
                                <Avatar src={project.ownerAvatar} name={project.ownerName} size={26} />
                                <span className="truncate text-[12.5px] font-medium" style={{ color: 'var(--cb-ink-2)' }}>
                                  {project.ownerName}
                                </span>
                              </div>

                              {project.isMine ? (
                                <button
                                  type="button"
                                  className="cb-btn-ghost shrink-0"
                                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                                  onClick={() => setTab('teams')}
                                >
                                  Manage
                                </button>
                              ) : acceptedProjectIds.includes(project.id) ? (
                                <button
                                  type="button"
                                  className="cb-btn-primary shrink-0"
                                  style={{ height: 34, padding: '0 12px', fontSize: 12.5, background: '#16a34a' }}
                                  onClick={() => openProjectChat(project)}
                                >
                                  <MessageIcon size={13} /> Joined · Chat
                                </button>
                              ) : requested ? (
                                <button
                                  type="button"
                                  className="cb-btn-ghost cb-btn-done shrink-0"
                                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                                  onClick={() => toggleRequestJoin(project)}
                                >
                                  <CheckIcon size={13} /> Requested
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="cb-btn-primary shrink-0"
                                  style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                                  onClick={() => setSelectedProject(project)}
                                >
                                  Join Project
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  {!hydrating && filteredProjects.length === 0 && (
                    <div className="py-16 text-center text-[14px]" style={{ color: 'var(--cb-ink-3)' }}>
                      No projects match that filter. Try clearing your search or post your own idea!
                    </div>
                  )}
                  {hydrating && (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="cb-card h-[320px] animate-pulse bg-white/80" />
                      ))}
                    </div>
                  )}
                </motion.div>
              )}

              {tab === 'teammates' && (
                <motion.div
                  key="teammates"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="mx-auto max-w-[1160px]"
                >
                  {/* Network Sub-Tabs */}
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border" style={{ borderColor: 'var(--cb-line)' }}>
                      <button
                        type="button"
                        className="px-4 py-1.5 rounded-full text-[13px] font-semibold cursor-pointer transition"
                        style={networkTab === 'discover' ? { background: '#0f172a', color: '#fff' } : { color: 'var(--cb-ink-2)' }}
                        onClick={() => setNetworkTab('discover')}
                      >
                        Discover ({filteredTeammates.length})
                      </button>
                      <button
                        type="button"
                        className="px-4 py-1.5 rounded-full text-[13px] font-semibold cursor-pointer transition"
                        style={networkTab === 'connections' ? { background: '#0f172a', color: '#fff' } : { color: 'var(--cb-ink-2)' }}
                        onClick={() => setNetworkTab('connections')}
                      >
                        Connections ({connectedTeammates.length})
                      </button>
                      <button
                        type="button"
                        className="px-4 py-1.5 rounded-full text-[13px] font-semibold cursor-pointer transition"
                        style={networkTab === 'requests' ? { background: '#0f172a', color: '#fff' } : { color: 'var(--cb-ink-2)' }}
                        onClick={() => setNetworkTab('requests')}
                      >
                        Requests ({incomingFriends.length + sentPendingTeammates.length})
                      </button>
                    </div>

                    {networkTab === 'discover' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border" style={{ borderColor: 'var(--cb-line)' }}>
                          {([
                            { id: 'all', label: 'All' },
                            { id: 'my_college', label: 'My College' },
                            { id: 'cross_college', label: 'Cross-College' },
                          ] as const).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className="px-3 py-1 rounded-full text-[12px] font-semibold cursor-pointer transition"
                              style={
                                collegeScope === opt.id
                                  ? { background: '#2563EB', color: '#fff' }
                                  : { color: 'var(--cb-ink-2)' }
                              }
                              onClick={() => setCollegeScope(opt.id)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        {allColleges.length > 0 && (
                          <select
                            className="cb-input"
                            style={{ width: 'auto', minWidth: 170, height: 36, padding: '0 12px', fontSize: 12.5, borderRadius: 999 }}
                            value={selectedCollege}
                            onChange={(e) => setSelectedCollege(e.target.value)}
                            aria-label="Filter students by college"
                          >
                            <option value="All">All Colleges</option>
                            {allColleges.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                  </div>

                  {networkTab === 'discover' && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-5 cb-no-scrollbar">
                      <button
                        type="button"
                        className="cb-chip shrink-0"
                        data-on={sortByMatch ? '' : undefined}
                        onClick={() => setSortByMatch((v) => !v)}
                      >
                        ✨ Best Match
                      </button>
                      {['All', ...MARKETPLACE_SKILLS].map((s) => (
                        <button
                          key={s}
                          type="button"
                          className="cb-chip shrink-0"
                          data-on={skillFilter === s ? '' : undefined}
                          onClick={() => setSkillFilter(s)}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}

                  {(networkTab === 'requests' || (networkTab === 'discover' && incomingFriends.length > 0)) && incomingFriends.length > 0 && (
                    <section className="mb-7">
                      <h2 className="su-display text-[17px] font-bold mb-3">
                        Incoming Connection Requests ({incomingFriends.length})
                      </h2>
                      <div className="space-y-3">
                        {incomingFriends.map((fr) => (
                          <div key={fr.id} className="cb-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <Avatar src={fr.avatar} name={fr.name} size={42} />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="su-display text-[15px] font-bold truncate">{fr.name}</span>
                                  {hasRealCollege && isRealCollegeName(fr.college) && (
                                    <span
                                      className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                                      style={
                                        isSameCollege(fr.college)
                                          ? { background: 'rgba(22,163,74,0.1)', color: '#15803d' }
                                          : { background: 'rgba(99,102,241,0.1)', color: '#4338ca' }
                                      }
                                    >
                                      {isSameCollege(fr.college) ? 'Same College' : 'Cross-College'}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[12px] truncate" style={{ color: 'var(--cb-ink-3)' }}>
                                  {displayCollege(fr.college)}
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                className="cb-btn-primary justify-center"
                                style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                                onClick={() => void respondToFriend(fr, 'accepted')}
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                className="cb-btn-ghost justify-center"
                                style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                                onClick={() => void respondToFriend(fr, 'declined')}
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {networkTab === 'requests' && (
                    <section className="mb-7">
                      <h2 className="su-display text-[17px] font-bold mb-3">
                        Sent Pending Requests ({sentPendingTeammates.length})
                      </h2>
                      {sentPendingTeammates.length === 0 && incomingFriends.length === 0 ? (
                        <div className="cb-card p-8 text-center text-[13.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                          No pending connection requests right now. Discover students across colleges to connect!
                        </div>
                      ) : sentPendingTeammates.length === 0 ? (
                        <div className="cb-card p-6 text-[13.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                          You have no outgoing pending requests.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {sentPendingTeammates.map((t) => (
                            <div key={t.id} className="cb-card p-3.5 sm:p-4 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <Avatar src={t.avatar} name={t.name} size={42} />
                                <div className="min-w-0">
                                  <div className="su-display text-[15px] font-bold truncate">{t.name}</div>
                                  <div className="text-[12px] truncate" style={{ color: 'var(--cb-ink-3)' }}>
                                    {displayCollege(t.college)} · {t.skills.slice(0, 2).join(', ')}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                className="cb-btn-ghost shrink-0 hover:!text-red-600 hover:!border-red-300 hover:!bg-red-50 transition"
                                style={{ height: 34, padding: '0 13px', fontSize: 12.5 }}
                                onClick={() => toggleInvite(t.id, t.name)}
                              >
                                <XIcon size={13} /> Cancel
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  )}

                  {networkTab === 'connections' && (
                    connectedTeammates.length === 0 ? (
                      <div className="cb-card p-10 text-center">
                        <p className="text-[14.5px] font-semibold" style={{ color: 'var(--cb-ink)' }}>
                          No connections yet
                        </p>
                        <p className="mt-1 text-[13px]" style={{ color: 'var(--cb-ink-3)' }}>
                          Connect with builders from your college or across colleges to message and collaborate.
                        </p>
                        <button
                          type="button"
                          className="cb-btn-primary mt-4"
                          onClick={() => setNetworkTab('discover')}
                        >
                          Discover Students
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                        {connectedTeammates.map((t) => (
                          <div key={t.id} className="cb-card p-5 flex flex-col">
                            <div
                              className="flex items-start gap-3.5 cursor-pointer"
                              onClick={() => setViewingStudent(t)}
                            >
                              <Avatar src={t.avatar} name={t.name} size={50} />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="su-display truncate text-[16px] font-bold hover:text-[#2563EB]">{t.name}</span>
                                  <VerifiedIcon size={15} />
                                  <span
                                    className="ml-auto rounded-full px-2 py-0.5 text-[10.5px] font-bold shrink-0"
                                    style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}
                                  >
                                    {computeTeammateMatch(editSkills, editCollege || user.college, t)}% Match
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                  <span
                                    className="text-[12.5px] font-medium"
                                    style={{ color: isRealCollegeName(t.college) ? 'var(--cb-accent)' : 'var(--cb-ink-3)' }}
                                  >
                                    {displayCollege(t.college)}
                                  </span>
                                  {hasRealCollege && isRealCollegeName(t.college) && (
                                    <span
                                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                      style={
                                        isSameCollege(t.college)
                                          ? { background: 'rgba(22,163,74,0.1)', color: '#15803d' }
                                          : { background: 'rgba(99,102,241,0.1)', color: '#4338ca' }
                                      }
                                    >
                                      {isSameCollege(t.college) ? 'Same College' : 'Cross-College'}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                                  @{t.handle} · {t.year}
                                </div>
                              </div>
                            </div>
                            <div className="mt-3.5 flex flex-wrap gap-1.5">
                              {t.skills.map((skill) => (
                                <span
                                  key={skill}
                                  className="rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold"
                                  style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                            <div className="mt-auto pt-4 mt-4 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--cb-line)' }}>
                              <span className="text-[11.5px] font-semibold text-emerald-700">✓ Connected</span>
                              <div className="flex items-center gap-1.5">
                                {myProjects.length > 0 && (
                                  <button
                                    type="button"
                                    className="cb-btn-ghost shrink-0"
                                    style={{ height: 34, padding: '0 10px', fontSize: 12 }}
                                    onClick={() => setInvitingStudent(t)}
                                  >
                                    Invite
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="cb-btn-primary shrink-0"
                                  style={{ height: 34, padding: '0 13px', fontSize: 12.5, background: '#16a34a' }}
                                  onClick={() => void startFriendChat(t)}
                                >
                                  <MessageIcon size={13} /> Message
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  )}

                  {networkTab === 'discover' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                      {filteredTeammates.map((t) => {
                        const invited = invitedIds.includes(t.id)
                        const isFriend = friendIds.includes(t.id)
                        return (
                          <div key={t.id} className="cb-card p-5 flex flex-col">
                            <div
                              className="flex items-start gap-3.5 cursor-pointer"
                              onClick={() => setViewingStudent(t)}
                            >
                              <Avatar src={t.avatar} name={t.name} size={52} />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="su-display truncate text-[16px] font-bold hover:text-[#2563EB]">{t.name}</span>
                                  <VerifiedIcon size={15} />
                                  <span
                                    className="ml-auto rounded-full px-2 py-0.5 text-[10.5px] font-bold shrink-0"
                                    style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}
                                  >
                                    {computeTeammateMatch(editSkills, editCollege || user.college, t)}% Match
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                  <span
                                    className="text-[12.5px] font-medium"
                                    style={{ color: isRealCollegeName(t.college) ? 'var(--cb-accent)' : 'var(--cb-ink-3)' }}
                                  >
                                    {displayCollege(t.college)}
                                  </span>
                                  {hasRealCollege && isRealCollegeName(t.college) && (
                                    <span
                                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                      style={
                                        isSameCollege(t.college)
                                          ? { background: 'rgba(22,163,74,0.1)', color: '#15803d' }
                                          : { background: 'rgba(99,102,241,0.1)', color: '#4338ca' }
                                      }
                                    >
                                      {isSameCollege(t.college) ? 'Same College' : 'Cross-College'}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                                  @{t.handle} · {t.year}
                                </div>
                              </div>
                            </div>

                            <p className="mt-3.5 text-[13px] leading-relaxed" style={{ color: 'var(--cb-ink-2)' }}>
                              {t.bio}
                            </p>

                            <div className="mt-3.5 flex flex-wrap gap-1.5">
                              {t.skills.map((skill) => (
                                <span
                                  key={skill}
                                  className="rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold"
                                  style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>

                            <div className="mt-auto pt-4 mt-4 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--cb-line)' }}>
                              <span className="text-[11.5px] font-medium truncate" style={{ color: '#15803d' }}>
                                ● {t.availability}
                              </span>
                              {isFriend ? (
                                <button
                                  type="button"
                                  className="cb-btn-primary shrink-0"
                                  style={{ height: 34, padding: '0 13px', fontSize: 12.5, background: '#16a34a' }}
                                  onClick={() => void startFriendChat(t)}
                                >
                                  <MessageIcon size={13} /> Message
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className={`cb-btn-ghost shrink-0 ${invited ? 'cb-btn-done' : ''}`}
                                  style={{ height: 34, padding: '0 13px', fontSize: 12.5 }}
                                  onClick={() => toggleInvite(t.id, t.name)}
                                >
                                  {invited ? (
                                    <>
                                      <CheckIcon size={13} /> Request Sent
                                    </>
                                  ) : (
                                    'Connect'
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                      {filteredTeammates.length === 0 && (
                        <div className="col-span-full cb-card p-10 text-center text-[13.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                          {!hasRealCollege && collegeScope !== 'all' ? (
                            <>
                              Set your real college name in{' '}
                              <button
                                type="button"
                                className="font-semibold text-[#2563EB] cursor-pointer hover:underline"
                                onClick={() => setTab('profile')}
                              >
                                Profile Settings
                              </button>{' '}
                              to unlock <strong>My College</strong> &amp; <strong>Cross-College</strong> matching.
                            </>
                          ) : (
                            <>
                              No students match{' '}
                              {skillFilter !== 'All' ? (
                                <>the <strong>{skillFilter}</strong> skill filter</>
                              ) : collegeScope === 'cross_college' ? (
                                <>a different college</>
                              ) : collegeScope === 'my_college' ? (
                                <>your college</>
                              ) : (
                                <>your current filters</>
                              )}
                              .{' '}
                              <button
                                type="button"
                                className="font-semibold text-[#2563EB] cursor-pointer hover:underline"
                                onClick={() => {
                                  setCollegeScope('all')
                                  setSelectedCollege('All')
                                  setSkillFilter('All')
                                  setSearch('')
                                }}
                              >
                                Reset filters
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}

              {tab === 'teams' && (
                <motion.div
                  key="teams"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="mx-auto max-w-[960px] space-y-8"
                >
                  {incomingProjectInvites.length > 0 && (
                    <section>
                      <h2 className="su-display text-[17px] font-bold mb-3.5">
                        Project Invitations ({incomingProjectInvites.length})
                      </h2>
                      <div className="space-y-3">
                        {incomingProjectInvites.map((inv) => (
                          <div key={inv.id} className="cb-card p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <img
                                src={inv.projectImage || PROJECT_COVERS[0]!}
                                alt={inv.projectTitle}
                                className="h-14 w-20 rounded-xl object-cover shrink-0 bg-slate-100"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="su-display text-[15px] font-bold truncate">{inv.projectTitle}</span>
                                  <span className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold" style={{ background: 'rgba(99,102,241,0.1)', color: '#4338ca' }}>
                                    Invited by {inv.fromName}
                                  </span>
                                </div>
                                {inv.projectCollege && (
                                  <div className="text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                                    {inv.projectCollege}
                                  </div>
                                )}
                                {inv.note && (
                                  <p className="mt-1 text-[12.5px]" style={{ color: 'var(--cb-ink-2)' }}>
                                    “{inv.note}”
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                className="cb-btn-primary justify-center"
                                style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                                onClick={() => void handleRespondProjectInvite(inv, 'accepted')}
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                className="cb-btn-ghost justify-center"
                                style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                                onClick={() => void handleRespondProjectInvite(inv, 'declined')}
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  <section>
                    <h2 className="su-display text-[17px] font-bold mb-3.5">
                      Incoming Join Requests ({incomingRequests.filter((r) => r.status === 'pending').length})
                    </h2>
                    {incomingRequests.length === 0 ? (
                      <div className="cb-card p-6 text-center text-[13.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                        No incoming join requests yet. Share your project ideas so students can apply!
                      </div>
                    ) : (
                      <div className="space-y-3 mb-8">
                        {incomingRequests.map((req) => {
                          const proj = projects.find((p) => p.id === req.projectId)
                          return (
                            <div key={req.id} className="cb-card p-4 flex flex-wrap items-center gap-4">
                              <Avatar src={req.applicantAvatar} name={req.applicantName} size={44} />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="su-display text-[15px] font-bold">{req.applicantName}</span>
                                  <span className="text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                                    {req.applicantCollege}
                                  </span>
                                  {proj && (
                                    <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}>
                                      {proj.title}
                                    </span>
                                  )}
                                </div>
                                {req.note && (
                                  <p className="mt-1 text-[12.5px]" style={{ color: 'var(--cb-ink-2)' }}>
                                    “{req.note}”
                                  </p>
                                )}
                              </div>
                              {req.status === 'pending' ? (
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    className="cb-btn-primary"
                                    style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                                    onClick={() => void respondToJoinRequest(req, 'accepted')}
                                  >
                                    Accept
                                  </button>
                                  <button
                                    type="button"
                                    className="cb-btn-ghost"
                                    style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                                    onClick={() => void respondToJoinRequest(req, 'declined')}
                                  >
                                    Decline
                                  </button>
                                </div>
                              ) : (
                                <span
                                  className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold capitalize shrink-0"
                                  style={{
                                    background: req.status === 'accepted' ? 'rgba(22,163,74,0.12)' : 'rgba(148,163,184,0.18)',
                                    color: req.status === 'accepted' ? '#15803d' : '#475569',
                                  }}
                                >
                                  {req.status}
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </section>

                  <section>
                    <div className="flex items-center justify-between mb-3.5">
                      <h2 className="su-display text-[17px] font-bold">Projects You Posted ({myProjects.length})</h2>
                      <button type="button" className="cb-btn-ghost" style={{ height: 34 }} onClick={() => setShowPostModal(true)}>
                        <PlusIcon size={14} /> New Idea
                      </button>
                    </div>
                    {myProjects.length === 0 ? (
                      <div className="cb-card p-8 text-center">
                        <p className="text-[14px] font-medium" style={{ color: 'var(--cb-ink-2)' }}>
                          You haven’t posted a project idea yet.
                        </p>
                        <p className="mt-1 text-[13px]" style={{ color: 'var(--cb-ink-3)' }}>
                          Share your idea and specify which skills you need to build your cross-college team.
                        </p>
                        <button type="button" className="cb-btn-primary mt-4" onClick={() => setShowPostModal(true)}>
                          <PlusIcon size={15} /> Post Your First Idea
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {myProjects.map((p) => (
                          <div key={p.id} className="cb-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <img
                                src={p.image}
                                alt={p.title}
                                className="h-14 w-20 sm:h-16 sm:w-24 rounded-xl object-cover shrink-0 bg-slate-100"
                                onError={(e) => { e.currentTarget.src = PROJECT_COVERS[0]! }}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                  <h3 className="su-display text-[15px] sm:text-[15.5px] font-bold truncate">{p.title}</h3>
                                  <span className="rounded-full px-2 py-0.5 text-[10.5px] sm:text-[11px] font-semibold" style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}>
                                    Owner
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[12px] sm:text-[12.5px] truncate" style={{ color: 'var(--cb-ink-2)' }}>
                                  {p.membersCount}/{p.maxMembers} members · {p.lookingFor.join(', ')}
                                </p>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                              <button type="button" className="cb-btn-primary w-full sm:w-auto justify-center" style={{ height: 34, padding: '0 12px', fontSize: 12.5 }} onClick={() => setWorkspaceProject(p)}>
                                <LayersIcon size={14} /> Workspace
                              </button>
                              <button type="button" className="cb-btn-ghost w-full sm:w-auto justify-center" style={{ height: 34, padding: '0 12px', fontSize: 12.5 }} onClick={() => openProjectChat(p)}>
                                <MessageIcon size={14} /> Chat
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section>
                    <h2 className="su-display text-[17px] font-bold mb-3.5">Joined Teams ({joinedProjects.length})</h2>
                    {joinedProjects.length === 0 ? (
                      <div className="cb-card p-6 text-[13.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                        Once a project owner accepts your join request, your team will appear here with live group chat.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {joinedProjects.map((p) => (
                          <div key={p.id} className="cb-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <img
                                src={p.image}
                                alt={p.title}
                                className="h-14 w-20 sm:h-16 sm:w-24 rounded-xl object-cover shrink-0 bg-slate-100"
                                onError={(e) => { e.currentTarget.src = PROJECT_COVERS[0]! }}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                  <h3 className="su-display text-[15px] sm:text-[15.5px] font-bold truncate">{p.title}</h3>
                                  <span className="rounded-full px-2 py-0.5 text-[10.5px] sm:text-[11px] font-semibold" style={{ background: 'rgba(22,163,74,0.12)', color: '#15803d' }}>
                                    Member
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[12px] sm:text-[12.5px] truncate" style={{ color: 'var(--cb-ink-2)' }}>
                                  {p.membersCount}/{p.maxMembers} members · Lead: {p.ownerName}
                                </p>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                              <button type="button" className="cb-btn-primary w-full sm:w-auto justify-center" style={{ height: 34, padding: '0 12px', fontSize: 12.5 }} onClick={() => setWorkspaceProject(p)}>
                                <LayersIcon size={14} /> Workspace
                              </button>
                              <button type="button" className="cb-btn-ghost w-full sm:w-auto justify-center" style={{ height: 34, padding: '0 12px', fontSize: 12.5 }} onClick={() => openProjectChat(p)}>
                                <MessageIcon size={14} /> Chat
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section>
                    <h2 className="su-display text-[17px] font-bold mb-3.5">Pending Join Requests ({requestedProjects.length})</h2>
                    {requestedProjects.length === 0 ? (
                      <div className="cb-card p-6 text-[13.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                        No pending requests yet. Browse <button type="button" className="font-semibold text-[#2563EB]" onClick={() => setTab('discover')}>Discover Projects</button> to request joining a team.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {requestedProjects.map((p) => (
                          <div key={p.id} className="cb-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <img
                                src={p.image}
                                alt={p.title}
                                className="h-14 w-20 sm:h-16 sm:w-24 rounded-xl object-cover shrink-0 bg-slate-100"
                                onError={(e) => { e.currentTarget.src = PROJECT_COVERS[0]! }}
                              />
                              <div className="min-w-0 flex-1">
                                <h3 className="su-display text-[15px] sm:text-[15.5px] font-bold truncate">{p.title}</h3>
                                <p className="mt-0.5 text-[12px] sm:text-[12.5px] truncate" style={{ color: 'var(--cb-ink-2)' }}>
                                  {p.college} · Lead: {p.ownerName}
                                </p>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                              <button type="button" className="cb-btn-ghost w-full sm:w-auto justify-center" style={{ height: 34, fontSize: 12.5 }} onClick={() => openProjectChat(p)}>
                                <MessageIcon size={14} /> Chat
                              </button>
                              <button type="button" className="cb-btn-ghost cb-btn-done w-full sm:w-auto justify-center" style={{ height: 34, fontSize: 12.5 }} onClick={() => toggleRequestJoin(p)}>
                                <CheckIcon size={13} /> Requested
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </motion.div>
              )}

              {tab === 'hackathons' && (
                <motion.div
                  key="hackathons"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <HackathonsView
                    hackathons={hackathons}
                    registeredIds={registeredHackIds}
                    registrationCounts={hackRegCounts}
                    onToggleRegister={handleToggleHackathon}
                    onCreateHackathon={handleCreateHackathon}
                    onFindTeammates={() => {
                      setNetworkTab('discover')
                      setTab('teammates')
                    }}
                  />
                </motion.div>
              )}

              {tab === 'community' && (
                <motion.div
                  key="community"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <CommunityHub
                    userId={supabaseUserId}
                    userName={user.name}
                    userCollege={editCollege || user.college}
                    userRole={editMemberRole}
                    userAvatar={user.photo}
                    isLiveDb={isLiveDb}
                    contacts={contacts}
                    projects={projects}
                    friendIdsCount={friendIds.length}
                    myProjectsCount={myProjects.length}
                    onNotify={notify}
                    onOpenStudent={(student) => setViewingStudent(student)}
                  />
                </motion.div>
              )}

              {tab === 'admin' && isAdminEmail(user.email) && (
                <motion.div
                  key="admin"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <AdminPanel
                    onNotify={notify}
                    onProjectsChanged={() => {
                      if (!isLiveDb) return
                      void dbFetchProjects(supabaseUserId, PROJECT_COVERS).then((list) => {
                        if (list) setProjects(list)
                      })
                    }}
                  />
                </motion.div>
              )}

              {tab === 'profile' && (
                <motion.div
                  key="profile"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="mx-auto max-w-[720px]"
                >
                  <div className="cb-card">
                    <div className="h-24" style={{ background: 'linear-gradient(125deg, #0f172a 0%, #1d4ed8 65%, #3b82f6 100%)' }} />
                    <div className="px-7 pb-7">
                      <div className="-mt-11 flex items-end justify-between gap-4">
                        <div className="relative rounded-full p-1 bg-white shadow-md">
                          <Avatar src={user.photo} name={user.name} size={78} />
                          <label
                            className="absolute bottom-1 right-1 grid size-7 place-items-center rounded-full bg-[#2563EB] text-white shadow cursor-pointer hover:bg-[#1D4ED8] transition"
                            title="Change profile photo"
                          >
                            <CameraIcon size={13} />
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={uploadingAvatar}
                              onChange={(e) => void handleAvatarUpload(e.target.files?.[0])}
                            />
                          </label>
                        </div>
                        <span className="rounded-full px-3 py-1 text-[12px] font-semibold" style={{ background: 'rgba(22,163,74,0.1)', color: '#15803d' }}>
                          {uploadingAvatar ? 'Uploading…' : '✓ Verified student'}
                        </span>
                      </div>

                      <div className="mt-4">
                        <h2 className="su-display text-[22px] font-bold">{user.name}</h2>
                        <div className="text-[13.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                          @{user.username} · {user.email}
                        </div>
                      </div>

                      <div className="mt-6 space-y-4">
                        <div>
                          <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                            College / University
                          </label>
                          <input className="cb-input" value={editCollege} onChange={(e) => setEditCollege(e.target.value)} />
                        </div>

                        <div>
                          <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                            Your Skills
                          </label>
                          <div className="flex flex-wrap gap-2 max-h-[160px] overflow-y-auto pr-1">
                            {MARKETPLACE_SKILLS.map((skill) => {
                              const on = editSkills.includes(skill)
                              return (
                                <button
                                  key={skill}
                                  type="button"
                                  className="cb-chip"
                                  data-on={on ? '' : undefined}
                                  onClick={() =>
                                    setEditSkills((prev) => (on ? prev.filter((x) => x !== skill) : [...prev, skill]))
                                  }
                                >
                                  {on && <CheckIcon size={12} />}
                                  {skill}
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                            Short Bio
                          </label>
                          <textarea className="cb-textarea" rows={3} value={editBio} onChange={(e) => setEditBio(e.target.value)} />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                              GitHub URL
                            </label>
                            <div className="relative flex items-center">
                              <span className="absolute left-3" style={{ color: 'var(--cb-ink-3)' }}>
                                <GithubIcon size={16} />
                              </span>
                              <input className="cb-input" style={{ paddingLeft: 36 }} value={editGithub} onChange={(e) => setEditGithub(e.target.value)} placeholder="github.com/username" />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                              LinkedIn URL
                            </label>
                            <input className="cb-input" value={editLinkedin} onChange={(e) => setEditLinkedin(e.target.value)} placeholder="linkedin.com/in/yourname" />
                          </div>

                          <div>
                            <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                              Portfolio / Website
                            </label>
                            <input className="cb-input" value={editPortfolio} onChange={(e) => setEditPortfolio(e.target.value)} placeholder="https://yourportfolio.com" />
                          </div>

                          <div>
                            <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                              Year &amp; Branch
                            </label>
                            <input className="cb-input" value={editYearBranch} onChange={(e) => setEditYearBranch(e.target.value)} placeholder="e.g., 2nd Year · CSE" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                            Availability
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {['Open to team up', 'Weekends only', 'Busy right now'].map((status) => (
                              <button
                                key={status}
                                type="button"
                                className="cb-chip"
                                data-on={editAvailability === status ? '' : undefined}
                                onClick={() => setEditAvailability(status)}
                              >
                                {status}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="mt-2.5">
                          <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                            Your Role
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {(['Student', 'Senior', 'Alumni', 'Mentor'] as const).map((role) => (
                              <button
                                key={role}
                                type="button"
                                className="cb-chip"
                                data-on={editMemberRole === role ? '' : undefined}
                                onClick={() => setEditMemberRole(role)}
                              >
                                {role}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="mt-2.5">
                          <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                            Profile Privacy
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="cb-chip"
                              data-on={editVisibility === 'public' ? '' : undefined}
                              onClick={() => setEditVisibility('public')}
                            >
                              🌐 Public (All Colleges)
                            </button>
                            <button
                              type="button"
                              className="cb-chip"
                              data-on={editVisibility === 'college_only' ? '' : undefined}
                              onClick={() => setEditVisibility('college_only')}
                            >
                              🔒 College Only
                            </button>
                          </div>
                        </div>

                        <div className="pt-2 flex justify-end">
                          <button type="button" className="cb-btn-primary" onClick={saveProfile}>
                            Save changes
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Danger Zone — Permanent Account Deletion */}
                  <div
                    className="cb-card p-5 sm:p-6 mt-5"
                    style={{ borderColor: 'rgba(220,38,38,0.22)', background: 'rgba(254,242,242,0.55)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <h3 className="su-display text-[16px] font-bold text-red-700">
                          Delete Account Permanently
                        </h3>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-red-600/85">
                          This permanently deletes your profile, projects, requests, posts, and account data. This action cannot be undone.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteConfirmText('')
                          setShowDeleteModal(true)
                        }}
                        className="rounded-xl border border-red-300 bg-white px-4 py-2 text-[13px] font-semibold text-red-600 hover:bg-red-600 hover:text-white hover:border-red-600 transition cursor-pointer shrink-0"
                      >
                        Delete Account
                      </button>
                    </div>
                  </div>

                  <AchievementsPanel
                    projectsPostedCount={myProjects.length}
                    joinedTeamsCount={joinedProjects.length}
                    connectionsCount={friendIds.length}
                    crossCollegeConnectionsCount={
                      connectedTeammates.filter(
                        (t) =>
                          hasRealCollege &&
                          isRealCollegeName(t.college) &&
                          !isSameCollege(t.college),
                      ).length
                    }
                    hackathonsJoinedCount={registeredHackIds.length}
                    userCollege={editCollege || user.college}
                    allCollegesCount={allColleges.length}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="cb-bottom-nav" aria-label="Mobile navigation">
        {[
          { id: 'home' as DashboardTab, short: 'Home', icon: UserIcon },
          { id: 'discover' as DashboardTab, short: 'Discover', icon: CompassIcon },
          { id: 'teammates' as DashboardTab, short: 'People', icon: UsersIcon },
          { id: 'teams' as DashboardTab, short: 'Teams', icon: LayersIcon },
          { id: 'messages' as DashboardTab, short: 'Chats', icon: MessageIcon },
        ].map(({ id, short, icon: Icon }) => {
          const active = tab === id
          return (
            <button
              key={id}
              type="button"
              className="cb-bottom-tab"
              data-active={active ? '' : undefined}
              onClick={() => {
                setTab(id)
                setShowProfileMenu(false)
              }}
            >
              <span className="relative">
                <Icon size={20} />
                {id === 'messages' && totalUnread > 0 && (
                  <span
                    className="absolute -right-2 -top-1 grid min-w-[16px] h-[16px] px-1 place-items-center rounded-full text-[9.5px] font-bold text-white"
                    style={{ background: '#2563EB' }}
                  >
                    {totalUnread}
                  </span>
                )}
              </span>
              <span>{short}</span>
            </button>
          )
        })}
      </nav>

      {/* Project Detail Modal */}
      <AnimatePresence>
        {selectedProject && (
          <motion.div
            className="cb-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedProject(null)}
          >
            <motion.div
              className="cb-modal"
              initial={{ scale: 0.94, y: 18, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative h-48 overflow-hidden">
                <img src={selectedProject.image} alt={selectedProject.title} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="absolute right-3.5 top-3.5 grid size-8 place-items-center rounded-full bg-white/90 text-slate-900 cursor-pointer"
                  aria-label="Close"
                >
                  <XIcon size={16} />
                </button>
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold" style={{ color: isRealCollegeName(selectedProject.college) ? 'var(--cb-accent)' : 'var(--cb-ink-3)' }}>
                    {displayCollege(selectedProject.college)} · {selectedProject.timeline}
                  </span>
                  <span className="rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold" style={{ background: 'var(--cb-field)', color: 'var(--cb-ink-2)' }}>
                    {selectedProject.membersCount}/{selectedProject.maxMembers} joined
                  </span>
                </div>
                <h2 className="su-display mt-1.5 text-[22px] font-bold">{selectedProject.title}</h2>
                <p className="mt-2.5 text-[14px] leading-relaxed" style={{ color: 'var(--cb-ink-2)' }}>
                  {selectedProject.description}
                </p>

                <div className="mt-4">
                  <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--cb-ink-3)' }}>
                    {selectedProject.teamSlots?.length ? 'Team Slots Needed' : 'Open Roles Needed'}
                  </div>
                  {selectedProject.teamSlots?.length ? (
                    <div className="mt-2 space-y-1.5">
                      {selectedProject.teamSlots.map((slot) => (
                        <div
                          key={slot.label}
                          className="flex items-center justify-between rounded-xl px-3 py-2 border"
                          style={{ background: 'var(--cb-field)', borderColor: 'var(--cb-line)' }}
                        >
                          <span className="text-[12.5px] font-semibold" style={{ color: 'var(--cb-ink)' }}>
                            {slot.label}
                          </span>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold"
                            style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}
                          >
                            {slot.skill}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {selectedProject.lookingFor.map((r) => (
                        <span
                          key={r}
                          className="rounded-full px-3 py-1 text-[12px] font-semibold"
                          style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5">
                  <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                    Short intro note (optional)
                  </label>
                  <textarea
                    className="cb-textarea"
                    rows={2}
                    value={joinNote}
                    onChange={(e) => setJoinNote(e.target.value)}
                    placeholder={`Hi ${selectedProject.ownerName.split(' ')[0]}, I’m good at ${user.skills[0] || 'development'} and would love to help!`}
                  />
                </div>

                <div className="mt-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar src={selectedProject.ownerAvatar} name={selectedProject.ownerName} size={32} />
                    <div>
                      <div className="text-[13px] font-semibold">{selectedProject.ownerName}</div>
                      <div className="text-[11.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                        Project Lead
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="cb-btn-ghost"
                      style={{
                        height: 38,
                        padding: '0 12px',
                        fontSize: 12.5,
                        borderColor: myUpvotedIds.includes(selectedProject.id) ? '#2563EB' : undefined,
                        color: myUpvotedIds.includes(selectedProject.id) ? '#1D4ED8' : undefined,
                      }}
                      onClick={() => handleToggleUpvote(selectedProject.id)}
                    >
                      ▲ {upvoteCounts[selectedProject.id] ?? 0}
                    </button>
                    <button type="button" className="cb-btn-primary" onClick={() => toggleRequestJoin(selectedProject)}>
                      <SendIcon size={15} />
                      {requestedIds.includes(selectedProject.id) ? 'Withdraw Request' : 'Send Join Request'}
                    </button>
                  </div>
                </div>

                {/* Idea Incubator: Public Feedback & Brainstorming Comments */}
                <div className="mt-6 pt-4 border-t" style={{ borderColor: 'var(--cb-line)' }}>
                  <div className="text-[12px] font-bold uppercase tracking-[0.06em] mb-2.5" style={{ color: 'var(--cb-ink-3)' }}>
                    Idea Feedback &amp; Discussion ({projectComments.length})
                  </div>
                  <div className="space-y-2 max-h-[180px] overflow-y-auto mb-3 pr-1">
                    {projectComments.length === 0 ? (
                      <div className="text-[12.5px] py-2" style={{ color: 'var(--cb-ink-3)' }}>
                        Be the first to share feedback or suggest an idea!
                      </div>
                    ) : (
                      projectComments.map((c) => (
                        <div key={c.id} className="rounded-xl p-2.5 border bg-slate-50" style={{ borderColor: 'var(--cb-line)' }}>
                          <div className="flex items-center gap-2">
                            <Avatar src={c.authorAvatar} name={c.authorName} size={22} />
                            <span className="text-[12px] font-bold">{c.authorName}</span>
                            {c.authorCollege && (
                              <span className="text-[11px]" style={{ color: 'var(--cb-ink-3)' }}>
                                · {c.authorCollege}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[12.5px]" style={{ color: 'var(--cb-ink-2)' }}>
                            {c.text}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      className="cb-input"
                      style={{ height: 36, fontSize: 13 }}
                      placeholder="Give feedback or ask a question…"
                      value={commentDraft}
                      onChange={(e) => setCommentDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handlePostComment()
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="cb-btn-ghost shrink-0"
                      style={{ height: 36, padding: '0 12px', fontSize: 12.5 }}
                      onClick={handlePostComment}
                    >
                      Post
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Student Profile Modal */}
      <AnimatePresence>
        {viewingStudent && (
          <StudentProfileModal
            student={viewingStudent}
            projects={projects}
            isSameCollege={isSameCollege(viewingStudent.college)}
            showCollegeBadge={Boolean(hasRealCollege && isRealCollegeName(viewingStudent.college))}
            isConnected={friendIds.includes(viewingStudent.id)}
            isRequested={invitedIds.includes(viewingStudent.id)}
            canInviteToProject={myProjects.length > 0}
            onClose={() => setViewingStudent(null)}
            onConnect={() => toggleInvite(viewingStudent.id, viewingStudent.name)}
            onMessage={() => void startFriendChat(viewingStudent)}
            onInviteToProject={() => setInvitingStudent(viewingStudent)}
            onOpenProject={(p) => setSelectedProject(p)}
          />
        )}
      </AnimatePresence>

      {/* Invite Student to Project Modal */}
      <AnimatePresence>
        {invitingStudent && (
          <InviteToProjectModal
            student={invitingStudent}
            myProjects={myProjects}
            sentInviteKeys={sentProjectInviteKeys}
            onClose={() => setInvitingStudent(null)}
            onSendInvite={handleSendProjectInvite}
          />
        )}
      </AnimatePresence>

      {/* Team Workspace Modal (Project Links + Shared Task Board) */}
      <AnimatePresence>
        {workspaceProject && (
          <TeamWorkspace
            project={projects.find((p) => p.id === workspaceProject.id) ?? workspaceProject}
            userId={supabaseUserId}
            userName={user.name}
            onClose={() => setWorkspaceProject(null)}
            onOpenChat={openProjectChat}
            onUpdateProject={(projectId, patch) => {
              setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, ...patch } : p)))
            }}
            onNotify={notify}
          />
        )}
      </AnimatePresence>

      {/* Post Idea Modal */}
      <AnimatePresence>
        {showPostModal && (
          <motion.div
            className="cb-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowPostModal(false)}
          >
            <motion.div
              className="cb-modal p-6"
              initial={{ scale: 0.94, y: 18, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="su-display text-[20px] font-bold">Post a Project Idea</h2>
                  <p className="text-[13px]" style={{ color: 'var(--cb-ink-2)' }}>
                    Tell students what you’re building and which skills you need.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPostModal(false)}
                  className="grid size-8 place-items-center rounded-full hover:bg-slate-100 cursor-pointer"
                  aria-label="Close"
                >
                  <XIcon size={18} />
                </button>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                    Project Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    ref={ideaTitleRef}
                    className={`cb-input ${ideaErrors.title ? '!border-red-500 !bg-red-50/40' : ''}`}
                    value={ideaTitle}
                    onChange={(e) => {
                      setIdeaTitle(e.target.value)
                      if (ideaErrors.title && e.target.value.trim().length >= 3) {
                        setIdeaErrors((prev) => ({ ...prev, title: undefined }))
                      }
                    }}
                    placeholder="e.g., Campus Carpool Finder"
                  />
                  {ideaErrors.title && (
                    <p className="mt-1 text-[12px] font-medium text-red-600">{ideaErrors.title}</p>
                  )}
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                    Brief Pitch <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    ref={ideaSummaryRef}
                    className={`cb-textarea ${ideaErrors.summary ? '!border-red-500 !bg-red-50/40' : ''}`}
                    rows={3}
                    value={ideaSummary}
                    onChange={(e) => {
                      setIdeaSummary(e.target.value)
                      if (ideaErrors.summary && e.target.value.trim().length >= 8) {
                        setIdeaErrors((prev) => ({ ...prev, summary: undefined }))
                      }
                    }}
                    placeholder="Describe what you're building and what you've already completed..."
                  />
                  {ideaErrors.summary && (
                    <p className="mt-1 text-[12px] font-medium text-red-600">{ideaErrors.summary}</p>
                  )}
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                    Cover Image (Optional)
                  </label>
                  <div className="flex items-center gap-3">
                    {ideaCoverUrl ? (
                      <img src={ideaCoverUrl} alt="Cover preview" className="h-14 w-24 rounded-xl object-cover border shrink-0" style={{ borderColor: 'var(--cb-line)' }} />
                    ) : (
                      <div className="h-14 w-24 rounded-xl border border-dashed grid place-items-center text-[11px] shrink-0" style={{ borderColor: 'var(--cb-line)', color: 'var(--cb-ink-3)' }}>
                        Default
                      </div>
                    )}
                    <label className="cb-btn-ghost cursor-pointer" style={{ height: 34, fontSize: 12.5 }}>
                      <CameraIcon size={14} />
                      <span>{uploadingCover ? 'Uploading…' : ideaCoverUrl ? 'Change Image' : 'Upload Cover'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingCover}
                        onChange={(e) => void handleCoverUpload(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                      Category
                    </label>
                    <select
                      className="cb-input"
                      style={{ height: 40, fontSize: 13 }}
                      value={ideaCategory}
                      onChange={(e) => setIdeaCategory(e.target.value as 'Project' | 'Hackathon' | 'Startup' | 'Research')}
                    >
                      {PROJECT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                      Visibility
                    </label>
                    <select
                      className="cb-input"
                      style={{ height: 40, fontSize: 13 }}
                      value={ideaVisibility}
                      onChange={(e) => setIdeaVisibility(e.target.value as 'public' | 'college_only')}
                    >
                      <option value="public">🌐 Public (All Colleges)</option>
                      <option value="college_only">🔒 College Only</option>
                    </select>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[12px] font-semibold" style={{ color: 'var(--cb-ink-2)' }}>
                      Target Team Size
                    </label>
                    <span className="rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold" style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}>
                      {ideaMax} students
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={6}
                    value={ideaMax}
                    onChange={(e) => setIdeaMax(Number(e.target.value))}
                    className="w-full accent-[#2563EB]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[12px] font-semibold" style={{ color: 'var(--cb-ink-2)' }}>
                      Assign Skills by Student Slot
                    </label>
                    <span className="text-[11.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                      You + {ideaMax - 1} needed
                    </span>
                  </div>

                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {/* Slot 0: Project Lead (Current user) */}
                    <div
                      className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2 border"
                      style={{ background: 'rgba(37,99,235,0.06)', borderColor: 'rgba(37,99,235,0.18)' }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={user.photo} name={user.name} size={26} />
                        <span className="text-[13px] font-semibold truncate">You (Lead)</span>
                      </div>
                      <span className="rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1D4ED8] bg-white border border-blue-200 shrink-0">
                        {user.skills[0] || 'Project Lead'}
                      </span>
                    </div>

                    {/* Dynamic Student 1, Student 2, ... slots */}
                    {Array.from({ length: ideaMax - 1 }, (_, i) => {
                      const selectedSkill = slotSkills[i] ?? 'Backend'
                      const isOther = selectedSkill === 'Other'
                      return (
                        <div
                          key={i}
                          className="rounded-xl px-3.5 py-2 border"
                          style={{ background: 'var(--cb-field)', borderColor: 'var(--cb-line)' }}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="grid size-[26px] rounded-full place-items-center text-[11px] font-bold shrink-0"
                                style={{ background: '#e2e8f0', color: '#334155' }}
                              >
                                {i + 1}
                              </span>
                              <span className="text-[13px] font-semibold" style={{ color: 'var(--cb-ink)' }}>
                                Student {i + 1}
                              </span>
                            </div>
                            <select
                              className="cb-input"
                              style={{ width: 150, height: 34, padding: '0 10px', fontSize: 12.5, borderRadius: 10 }}
                              value={selectedSkill}
                              onChange={(e) => {
                                const val = e.target.value
                                setSlotSkills((prev) => {
                                  const next = [...prev]
                                  next[i] = val
                                  return next
                                })
                              }}
                            >
                              {MARKETPLACE_SKILLS.map((skill) => (
                                <option key={skill} value={skill}>
                                  {skill}
                                </option>
                              ))}
                              <option value="Other">Other…</option>
                            </select>
                          </div>
                          {isOther && (
                            <input
                              className="cb-input mt-2"
                              style={{ height: 34, fontSize: 12.5, borderRadius: 10 }}
                              placeholder="Type custom skill or role (e.g., Marketing, Blockchain)"
                              value={customSlotSkills[i] ?? ''}
                              onChange={(e) => {
                                const val = e.target.value
                                setCustomSlotSkills((prev) => {
                                  const next = [...prev]
                                  next[i] = val
                                  return next
                                })
                              }}
                            />
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {/* Role count summary so duplicate roles (e.g., 2× Backend) are clear */}
                  {(() => {
                    const counts = new Map<string, number>()
                    for (let i = 0; i < ideaMax - 1; i++) {
                      const picked = slotSkills[i] ?? 'Backend'
                      const label = picked === 'Other' ? (customSlotSkills[i]?.trim() || 'Other') : picked
                      counts.set(label, (counts.get(label) ?? 0) + 1)
                    }
                    return (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium" style={{ color: 'var(--cb-ink-3)' }}>
                          Team summary:
                        </span>
                        {Array.from(counts.entries()).map(([skill, count]) => (
                          <span
                            key={skill}
                            className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                            style={{ background: 'rgba(37,99,235,0.09)', color: '#1D4ED8' }}
                          >
                            {count > 1 ? `${count}× ` : ''}{skill}
                          </span>
                        ))}
                      </div>
                    )
                  })()}
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2.5">
                <button type="button" className="cb-btn-ghost" onClick={() => setShowPostModal(false)}>
                  Cancel
                </button>
                <button type="button" className="cb-btn-primary" onClick={submitIdea}>
                  Publish Idea
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Permanent Delete Account Confirmation Modal */}
      <AnimatePresence>
        {showDeleteModal && (
          <motion.div
            className="cb-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !deletingAccount && setShowDeleteModal(false)}
          >
            <motion.div
              className="cb-modal p-6"
              style={{ maxWidth: 440, width: 'calc(100vw - 24px)' }}
              initial={{ scale: 0.94, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="su-display text-[19px] font-bold text-red-700">
                    Permanently Delete Account?
                  </h2>
                  <p className="mt-1 text-[13px] leading-relaxed" style={{ color: 'var(--cb-ink-2)' }}>
                    Your profile (<strong>{user.email}</strong>), posted projects, comments, posts, and chats will be deleted forever. This cannot be undone.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setShowDeleteModal(false)}
                  className="grid size-8 place-items-center rounded-full hover:bg-slate-100 cursor-pointer shrink-0"
                  aria-label="Close"
                >
                  <XIcon size={17} />
                </button>
              </div>

              <div className="mt-4">
                <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                  Type <strong>DELETE</strong> to confirm
                </label>
                <input
                  className="cb-input focus:!border-red-500"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  autoFocus
                />
              </div>

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  className="cb-btn-ghost"
                  disabled={deletingAccount}
                  onClick={() => setShowDeleteModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE' || deletingAccount}
                  onClick={() => void handleDeleteAccount()}
                  className="rounded-xl bg-red-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-red-700 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {deletingAccount ? 'Deleting…' : 'Delete Forever'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className={`cb-toast ${toast.action ? 'cb-toast--clickable' : ''}`}
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            role={toast.action ? 'button' : 'status'}
            tabIndex={toast.action ? 0 : undefined}
            onClick={() => {
              if (toast.action) openNotification(toast.action)
            }}
            onKeyDown={(e) => {
              if (toast.action && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault()
                openNotification(toast.action)
              }
            }}
          >
            <span className="grid size-5 place-items-center rounded-full bg-emerald-500 text-white shrink-0">
              <CheckIcon size={12} />
            </span>
            <span>{toast.msg}</span>
            {toast.action && (
              <span className="ml-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-blue-200 shrink-0">
                Open →
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export { BRAND }
