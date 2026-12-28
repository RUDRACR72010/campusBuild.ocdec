import './dashboard.css'
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BRAND, SKILLS } from '../signup-flow-web/data'
import { Logo, LogoMark } from '../signup-flow-web/parts'
import type { AccountResult } from '../signup-flow-web/useSignupFlow'
import { INITIAL_GROUPS, INITIAL_PROJECTS, PROJECT_COVERS, TEAMMATES, type ChatGroup, type ChatMessage, type DashboardTab, type ProjectItem, type TeammateItem } from './data'
import { GroupChat } from './GroupChat'
import {
  CheckIcon,
  CompassIcon,
  GithubIcon,
  LayersIcon,
  LogOutIcon,
  MessageIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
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
  if (src) {
    return (
      <img
        src={src}
        alt={name}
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
  { id: 'discover', label: 'Discover Projects', icon: CompassIcon },
  { id: 'teammates', label: 'Find Teammates', icon: UsersIcon },
  { id: 'teams', label: 'My Teams', icon: LayersIcon },
  { id: 'messages', label: 'Group Chats', icon: MessageIcon },
]

export function Dashboard({ user, initialTab = 'discover', onUpdateUser, onLogout }: DashboardProps) {
  const [tab, setTab] = useState<DashboardTab>(initialTab)
  const [search, setSearch] = useState('')
  const [skillFilter, setSkillFilter] = useState<string>('All')
  const [projects, setProjects] = useState<ProjectItem[]>(INITIAL_PROJECTS)
  const [contacts, setContacts] = useState<TeammateItem[]>(() => {
    try {
      const saved = localStorage.getItem('cb_contacts_v1')
      return saved ? (JSON.parse(saved) as TeammateItem[]) : TEAMMATES
    } catch {
      return TEAMMATES
    }
  })
  const [groups, setGroups] = useState<ChatGroup[]>(() => {
    try {
      const saved = localStorage.getItem('cb_groups_v1')
      return saved ? (JSON.parse(saved) as ChatGroup[]) : INITIAL_GROUPS
    } catch {
      return INITIAL_GROUPS
    }
  })
  const [activeGroupId, setActiveGroupId] = useState<string>(() => INITIAL_GROUPS[0]!.id)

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
  const [invitedIds, setInvitedIds] = useState<string[]>([])
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null)
  const [joinNote, setJoinNote] = useState('')
  const [showPostModal, setShowPostModal] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  // Post idea form
  const [ideaTitle, setIdeaTitle] = useState('')
  const [ideaSummary, setIdeaSummary] = useState('')
  const [ideaMax, setIdeaMax] = useState(4)
  const [slotSkills, setSlotSkills] = useState<string[]>(['Backend', 'UI/UX', 'AI / ML', 'App Dev', 'DevOps'])
  const [customSlotSkills, setCustomSlotSkills] = useState<string[]>(['', '', '', '', ''])

  // Editable profile state
  const [editCollege, setEditCollege] = useState(user.college)
  const [editSkills, setEditSkills] = useState<string[]>(user.skills)
  const [editBio, setEditBio] = useState('Building real-world student projects and looking to collaborate across colleges.')
  const [editGithub, setEditGithub] = useState(`github.com/${user.username}`)

  const notify = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800)
  }

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase()
    return projects.filter((p) => {
      const matchSkill = skillFilter === 'All' || p.lookingFor.includes(skillFilter)
      const matchQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.college.toLowerCase().includes(q) ||
        p.lookingFor.some((s) => s.toLowerCase().includes(q))
      return matchSkill && matchQuery
    })
  }, [projects, skillFilter, search])

  const filteredTeammates = useMemo(() => {
    const q = search.trim().toLowerCase()
    return contacts.filter((t) => {
      const matchSkill = skillFilter === 'All' || t.skills.includes(skillFilter)
      const matchQuery =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.college.toLowerCase().includes(q) ||
        t.skills.some((s) => s.toLowerCase().includes(q))
      return matchSkill && matchQuery
    })
  }, [contacts, skillFilter, search])

  const matchingRolesCount = useMemo(
    () => projects.filter((p) => !p.isMine && p.lookingFor.some((s) => user.skills.includes(s))).length,
    [projects, user.skills],
  )

  const myProjects = useMemo(() => projects.filter((p) => p.isMine), [projects])
  const requestedProjects = useMemo(() => projects.filter((p) => requestedIds.includes(p.id)), [projects, requestedIds])
  const totalUnread = useMemo(() => groups.reduce((acc, g) => acc + g.unread, 0), [groups])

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
            messages: [...g.messages, msg],
          }
          : g,
      ),
    )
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
          { name: user.name, college: user.college || 'Student', role: 'You', avatar: user.photo, online: true },
          ...(project.isMine
            ? []
            : [{ name: project.ownerName, college: project.college, role: 'Lead', avatar: project.ownerAvatar, online: true }]),
        ],
        messages: [
          {
            id: `init-${Date.now()}`,
            senderName: project.ownerName,
            senderCollege: project.college,
            senderAvatar: project.ownerAvatar,
            text: `Welcome to the ${project.title} group chat!`,
            time: 'Now',
          },
        ],
      }
      setGroups((prev) => [created, ...prev])
      setActiveGroupId(created.id)
    }
    setTab('messages')
  }

  const toggleRequestJoin = (project: ProjectItem) => {
    if (requestedIds.includes(project.id)) {
      setRequestedIds((ids) => ids.filter((id) => id !== project.id))
      notify(`Request withdrawn from "${project.title}"`)
      return
    }
    setRequestedIds((ids) => [...ids, project.id])
    notify(`Join request sent to ${project.ownerName} (${project.college})`)
    setJoinNote('')
    setSelectedProject(null)
  }

  const toggleInvite = (id: string, name: string) => {
    if (invitedIds.includes(id)) {
      setInvitedIds((list) => list.filter((x) => x !== id))
      notify(`Invite removed for ${name}`)
    } else {
      setInvitedIds((list) => [...list, id])
      notify(`Team invite sent to ${name}`)
    }
  }

  const submitIdea = () => {
    if (ideaTitle.trim().length < 3 || ideaSummary.trim().length < 8) return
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
    const nextProject: ProjectItem = {
      id: `custom-${Date.now()}`,
      title: ideaTitle.trim(),
      summary: ideaSummary.trim(),
      description: ideaSummary.trim(),
      image: PROJECT_COVERS[projects.length % PROJECT_COVERS.length]!,
      college: user.college || 'Your College',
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
    }
    setProjects((prev) => [nextProject, ...prev])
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
    setIdeaMax(4)
    setSlotSkills(['Backend', 'UI/UX', 'AI / ML', 'App Dev', 'DevOps'])
    setCustomSlotSkills(['', '', '', '', ''])
    setShowPostModal(false)
    setTab('teams')
    notify(`"${nextProject.title}" is now live across colleges!`)
  }

  const saveProfile = () => {
    onUpdateUser({ ...user, college: editCollege.trim() || user.college, skills: editSkills })
    notify('Profile updated')
  }

  const headers: Record<DashboardTab, [string, string]> = {
    discover: ['Discover Projects', 'Find open student ideas matching your skills across colleges.'],
    teammates: ['Find Teammates', 'Connect with verified builders for your project or next hackathon.'],
    teams: ['My Teams', 'Manage your posted project ideas and pending join requests.'],
    messages: ['Group Chats', 'Collaborate in real time with your cross-college project teams.'],
    profile: ['Your Profile', 'Keep your college and skills up to date for better team matches.'],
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
          </label>

          <button type="button" className="cb-btn-primary" onClick={() => setShowPostModal(true)}>
            <PlusIcon size={15} />
            <span>Post Idea</span>
          </button>

          <div className="relative">
            <button
              type="button"
              className="cb-profile-pill"
              onClick={() => setShowProfileMenu((s) => !s)}
              aria-label="Profile menu"
            >
              <Avatar src={user.photo} name={user.name} size={30} />
              <span className="hidden xl:inline max-w-[96px] truncate">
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
                      setTab('profile')
                      setShowProfileMenu(false)
                    }}
                  >
                    <UserIcon size={15} /> Profile Settings
                  </button>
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
            contacts={contacts}
            groups={groups}
            activeGroupId={activeGroupId}
            onSelectGroup={selectGroup}
            onSendMessage={sendMessageToGroup}
            onUpdateGroup={updateGroup}
            onCreateGroup={(g) => setGroups((prev) => [g, ...prev])}
            onAddContact={(c) => setContacts((prev) => [c, ...prev])}
            onNotify={notify}
          />
        ) : (
          <div className="cb-scroll">
            <div className="mx-auto max-w-[1160px] mb-5">
              <h1 className="su-display text-[22px] sm:text-[24px] font-bold tracking-[-0.025em]">{headers[tab][0]}</h1>
              <p className="mt-0.5 text-[13px] sm:text-[13.5px]" style={{ color: 'var(--cb-ink-2)' }}>
                {headers[tab][1]}
              </p>
              {(tab === 'discover' || tab === 'teammates') && (
                <label className="cb-search mt-3 md:hidden" style={{ width: '100%' }}>
                  <SearchIcon size={15} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tab === 'discover' ? 'Search projects, colleges…' : 'Search students, skills…'}
                  />
                </label>
              )}
            </div>
            <AnimatePresence mode="wait">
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
                      { label: 'Active Projects', value: String(projects.length) },
                      { label: 'Matching Your Skills', value: String(matchingRolesCount), accent: true },
                      { label: 'Verified Colleges', value: '120+' },
                      { label: 'Pending Requests', value: String(requestedIds.length) },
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

                  {/* Skill filters */}
                  <div className="flex flex-wrap items-center gap-2 mb-6">
                    {['All', ...SKILLS].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="cb-chip"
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
                              {project.stage}
                            </span>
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
                            <div className="mt-1 text-[13.5px] sm:text-[12.5px] font-semibold" style={{ color: '#1d4ed8' }}>
                              {project.college}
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
                                <Avatar src={project.ownerAvatar} name={project.ownerName} size={28} />
                                <span className="truncate text-[12.5px] font-medium" style={{ color: 'var(--cb-ink-2)' }}>
                                  {project.ownerName}
                                </span>
                              </div>

                              {project.isMine ? (
                                <span className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold" style={{ background: 'var(--cb-field)', color: 'var(--cb-ink-2)' }}>
                                  Your idea
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className={`cb-btn-ghost ${requested ? 'cb-btn-done' : ''}`}
                                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                                  onClick={() => (requested ? toggleRequestJoin(project) : setSelectedProject(project))}
                                >
                                  {requested ? (
                                    <>
                                      <CheckIcon size={13} /> Requested
                                    </>
                                  ) : (
                                    'Request to Join'
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  {filteredProjects.length === 0 && (
                    <div className="py-16 text-center text-[14px]" style={{ color: 'var(--cb-ink-3)' }}>
                      No projects match that filter. Try clearing your search or post your own idea!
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
                  <div className="flex flex-wrap items-center gap-2 mb-6">
                    {['All', ...SKILLS].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="cb-chip"
                        data-on={skillFilter === s ? '' : undefined}
                        onClick={() => setSkillFilter(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {filteredTeammates.map((t) => {
                      const invited = invitedIds.includes(t.id)
                      return (
                        <div key={t.id} className="cb-card p-5 flex flex-col">
                          <div className="flex items-start gap-3.5">
                            <Avatar src={t.avatar} name={t.name} size={52} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="su-display truncate text-[16px] font-bold">{t.name}</span>
                                <VerifiedIcon size={15} />
                              </div>
                              <div className="text-[12.5px] font-medium" style={{ color: 'var(--cb-accent)' }}>
                                {t.college}
                              </div>
                              <div className="text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                                {t.year} · {t.projects} projects shipped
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

                          <div className="mt-auto pt-4 mt-4 border-t flex items-center justify-between" style={{ borderColor: 'var(--cb-line)' }}>
                            <span className="text-[11.5px] font-medium" style={{ color: '#15803d' }}>
                              ● {t.availability}
                            </span>
                            <button
                              type="button"
                              className={`cb-btn-ghost ${invited ? 'cb-btn-done' : ''}`}
                              style={{ height: 34, padding: '0 13px', fontSize: 12.5 }}
                              onClick={() => toggleInvite(t.id, t.name)}
                            >
                              {invited ? (
                                <>
                                  <CheckIcon size={13} /> Invited
                                </>
                              ) : (
                                'Invite to Team'
                              )}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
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
                          <div key={p.id} className="cb-card p-4 flex items-center gap-4">
                            <img src={p.image} alt={p.title} className="h-16 w-24 rounded-xl object-cover shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="su-display text-[15.5px] font-bold truncate">{p.title}</h3>
                                <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}>
                                  Owner
                                </span>
                              </div>
                              <p className="mt-0.5 text-[12.5px] truncate" style={{ color: 'var(--cb-ink-2)' }}>
                                Looking for: {p.lookingFor.join(', ')}
                              </p>
                            </div>
                            <span className="text-[12.5px] font-semibold shrink-0" style={{ color: 'var(--cb-ink-2)' }}>
                              {p.membersCount}/{p.maxMembers} members
                            </span>
                            <button type="button" className="cb-btn-ghost shrink-0" style={{ height: 34 }} onClick={() => openProjectChat(p)}>
                              <MessageIcon size={14} /> Open Chat
                            </button>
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
                          <div key={p.id} className="cb-card p-4 flex items-center gap-4">
                            <img src={p.image} alt={p.title} className="h-16 w-24 rounded-xl object-cover shrink-0" />
                            <div className="min-w-0 flex-1">
                              <h3 className="su-display text-[15.5px] font-bold truncate">{p.title}</h3>
                              <p className="mt-0.5 text-[12.5px]" style={{ color: 'var(--cb-ink-2)' }}>
                                {p.college} · Lead: {p.ownerName}
                              </p>
                            </div>
                            <button type="button" className="cb-btn-ghost shrink-0" style={{ height: 34 }} onClick={() => openProjectChat(p)}>
                              <MessageIcon size={14} /> Chat
                            </button>
                            <button type="button" className="cb-btn-ghost cb-btn-done" style={{ height: 34 }} onClick={() => toggleRequestJoin(p)}>
                              <CheckIcon size={13} /> Requested
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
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
                        <div className="rounded-full p-1 bg-white shadow-md">
                          <Avatar src={user.photo} name={user.name} size={78} />
                        </div>
                        <span className="rounded-full px-3 py-1 text-[12px] font-semibold" style={{ background: 'rgba(22,163,74,0.1)', color: '#15803d' }}>
                          ✓ Verified student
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
                          <div className="flex flex-wrap gap-2">
                            {SKILLS.map((skill) => {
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

                        <div>
                          <label className="block text-[12px] font-semibold uppercase tracking-[0.06em] mb-1.5" style={{ color: 'var(--cb-ink-3)' }}>
                            GitHub / Portfolio Link
                          </label>
                          <div className="relative flex items-center">
                            <span className="absolute left-3" style={{ color: 'var(--cb-ink-3)' }}>
                              <GithubIcon size={16} />
                            </span>
                            <input className="cb-input" style={{ paddingLeft: 36 }} value={editGithub} onChange={(e) => setEditGithub(e.target.value)} />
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
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="cb-bottom-nav" aria-label="Mobile navigation">
        {[
          { id: 'discover' as DashboardTab, short: 'Discover', icon: CompassIcon },
          { id: 'teammates' as DashboardTab, short: 'Teammates', icon: UsersIcon },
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
                  <span className="text-[12.5px] font-semibold" style={{ color: 'var(--cb-accent)' }}>
                    {selectedProject.college} · {selectedProject.timeline}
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
                  <button type="button" className="cb-btn-primary" onClick={() => toggleRequestJoin(selectedProject)}>
                    <SendIcon size={15} />
                    {requestedIds.includes(selectedProject.id) ? 'Withdraw Request' : 'Send Join Request'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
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
                    Project Title
                  </label>
                  <input
                    className="cb-input"
                    value={ideaTitle}
                    onChange={(e) => setIdeaTitle(e.target.value)}
                    placeholder="e.g., Campus Carpool Finder"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                    Brief Pitch
                  </label>
                  <textarea
                    className="cb-textarea"
                    rows={3}
                    value={ideaSummary}
                    onChange={(e) => setIdeaSummary(e.target.value)}
                    placeholder="Describe what you're building and what you've already completed..."
                  />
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
                              {SKILLS.map((skill) => (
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

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="cb-toast"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
          >
            <span className="grid size-5 place-items-center rounded-full bg-emerald-500 text-white">
              <CheckIcon size={12} />
            </span>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export { BRAND }
