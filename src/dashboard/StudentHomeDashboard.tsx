import { useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { PROJECT_COVERS, type HackathonItem, type ProjectItem, type ProjectTaskItem } from './data'
import { LayersIcon, MessageIcon, PlusIcon, SendIcon } from './icons'

interface StudentHomeDashboardProps {
  userName: string
  myProjects: ProjectItem[]
  joinedProjects: ProjectItem[]
  tasksByProject: Record<string, ProjectTaskItem[]>
  joinedHackathons: HackathonItem[]
  pendingJoinCount: number
  pendingFriendCount: number
  pendingProjectInviteCount: number
  unreadMessagesCount: number
  onOpenWorkspace: (project: ProjectItem) => void
  onOpenChat: (project: ProjectItem) => void
  onPostIdea: () => void
  onGoToTab: (tab: 'discover' | 'teammates' | 'teams' | 'messages' | 'hackathons') => void
}

interface MentorMessage {
  id: string
  role: 'mentor' | 'user'
  text: string
  time: string
}

const QUICK_PROMPTS = [
  'आज क्या करूँ?',
  'कितना काम बाकी है?',
  'डेडलाइन से पहले पूरा होगा?',
  'टीम में कौन क्या कर रहा है?',
]

const nowLabel = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

function parseDeadlineWeeks(timeline: string): number {
  const nums = timeline.match(/\d+/g)?.map(Number).filter((n) => n > 0) ?? []
  if (nums.length === 0) return 4
  return nums[nums.length - 1]!
}

function getDeadlineStatus(project: ProjectItem, tasks: ProjectTaskItem[]): {
  label: string
  bg: string
  color: string
  risk: 'on_track' | 'at_risk' | 'done' | 'empty'
} {
  if (tasks.length === 0) {
    return { label: 'No tasks yet', bg: 'rgba(148,163,184,0.16)', color: '#475569', risk: 'empty' }
  }
  const done = tasks.filter((t) => t.status === 'done').length
  const pct = Math.round((done / tasks.length) * 100)
  if (pct === 100) {
    return { label: 'Completed ✓', bg: 'rgba(22,163,74,0.12)', color: '#15803d', risk: 'done' }
  }
  if (project.stage === 'Prototype' || pct >= 60) {
    return { label: 'On Track', bg: 'rgba(22,163,74,0.12)', color: '#15803d', risk: 'on_track' }
  }
  const weeks = parseDeadlineWeeks(project.timeline)
  const pending = tasks.length - done
  if (pending >= 4 && weeks <= 4 && pct < 40) {
    return { label: 'Needs Focus', bg: 'rgba(245,158,11,0.16)', color: '#b45309', risk: 'at_risk' }
  }
  return { label: 'In Progress', bg: 'rgba(37,99,235,0.12)', color: '#1D4ED8', risk: 'on_track' }
}

export function StudentHomeDashboard({
  userName,
  myProjects,
  joinedProjects,
  tasksByProject,
  joinedHackathons,
  pendingJoinCount,
  pendingFriendCount,
  pendingProjectInviteCount,
  unreadMessagesCount,
  onOpenWorkspace,
  onOpenChat,
  onPostIdea,
  onGoToTab,
}: StudentHomeDashboardProps) {
  const firstName = userName.trim().split(/\s+/)[0] || 'Builder'
  const activeProjects = useMemo(
    () => [
      ...myProjects.map((p) => ({ ...p, myRole: 'Owner' as const })),
      ...joinedProjects.map((p) => ({ ...p, myRole: 'Member' as const })),
    ],
    [myProjects, joinedProjects],
  )

  const allTasks = useMemo(() => {
    const list: { task: ProjectTaskItem; projectTitle: string; projectId: string }[] = []
    for (const p of activeProjects) {
      const pTasks = tasksByProject[p.id] ?? []
      for (const t of pTasks) {
        list.push({ task: t, projectTitle: p.title, projectId: p.id })
      }
    }
    return list
  }, [activeProjects, tasksByProject])

  const stats = useMemo(() => {
    const total = allTasks.length
    const done = allTasks.filter((x) => x.task.status === 'done').length
    const inProgress = allTasks.filter((x) => x.task.status === 'in_progress').length
    const todo = allTasks.filter((x) => x.task.status === 'todo').length
    const pending = todo + inProgress
    const pct = total > 0 ? Math.round((done / total) * 100) : 0
    return { total, done, inProgress, todo, pending, pct }
  }, [allTasks])

  const pendingItems = useMemo(
    () =>
      allTasks
        .filter((x) => x.task.status !== 'done')
        .sort((a, b) => (a.task.status === 'in_progress' ? -1 : b.task.status === 'in_progress' ? 1 : 0)),
    [allTasks],
  )

  const teamBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { name: string; todo: number; inProgress: number; done: number; activeTask: string }
    >()
    for (const item of allTasks) {
      const name = item.task.assigneeName?.trim() || 'Unassigned'
      const cur = map.get(name) ?? { name, todo: 0, inProgress: 0, done: 0, activeTask: '' }
      if (item.task.status === 'done') cur.done += 1
      else if (item.task.status === 'in_progress') {
        cur.inProgress += 1
        if (!cur.activeTask) cur.activeTask = item.task.title
      } else {
        cur.todo += 1
        if (!cur.activeTask) cur.activeTask = item.task.title
      }
      map.set(name, cur)
    }
    return Array.from(map.values()).sort((a, b) => b.inProgress + b.todo - (a.inProgress + a.todo))
  }, [allTasks])

  // Build smart AI Mentor reply directly from LIVE project/task/team/deadline data
  const buildMentorAnswer = (rawQuestion: string): string => {
    const q = rawQuestion.toLowerCase()
    const totalPendingAlerts = pendingJoinCount + pendingFriendCount + pendingProjectInviteCount

    const asksToday =
      q.includes('आज') ||
      q.includes('today') ||
      q.includes('kya kar') ||
      q.includes('what should') ||
      q.includes('next') ||
      q.includes('start')
    const asksRemaining =
      q.includes('कितना') ||
      q.includes('बाकी') ||
      q.includes('पेंडिंग') ||
      q.includes('pending') ||
      q.includes('left') ||
      q.includes('remaining') ||
      q.includes('kitna') ||
      q.includes('baki') ||
      q.includes('progress')
    const asksDeadline =
      q.includes('डेडलाइन') ||
      q.includes('deadline') ||
      q.includes('पूरा होगा') ||
      q.includes('finish') ||
      q.includes('complete') ||
      q.includes('on time') ||
      q.includes('समय')
    const asksTeam =
      q.includes('टीम') ||
      q.includes('कौन') ||
      q.includes('team') ||
      q.includes('who') ||
      q.includes('kaun') ||
      q.includes('member')

    if (asksToday) {
      const steps: string[] = []
      if (pendingProjectInviteCount > 0) {
        steps.push(`1. My Teams में ${pendingProjectInviteCount} project invitation का जवाब दो।`)
      }
      if (pendingJoinCount > 0) {
        steps.push(`${steps.length + 1}. तुम्हारे प्रोजेक्ट पर ${pendingJoinCount} join request pending हैं—उन्हें Accept/Decline करो।`)
      }
      if (pendingFriendCount > 0) {
        steps.push(`${steps.length + 1}. ${pendingFriendCount} friend request waiting हैं—Find Teammates में चेक करो।`)
      }
      const inProg = pendingItems.find((x) => x.task.status === 'in_progress')
      const topTodo = pendingItems.find((x) => x.task.status === 'todo')
      if (inProg) {
        steps.push(`${steps.length + 1}. सबसे पहले "${inProg.task.title}" (${inProg.projectTitle}) को पूरा करो—ये अभी In Progress है।`)
      }
      if (topTodo) {
        steps.push(`${steps.length + 1}. इसके बाद "${topTodo.task.title}" (${topTodo.projectTitle}) शुरू करो।`)
      }
      if (unreadMessagesCount > 0) {
        steps.push(`${steps.length + 1}. Group Chats में ${unreadMessagesCount} unread message का reply दो।`)
      }
      if (steps.length === 0) {
        if (activeProjects.length === 0) {
          return `अभी कोई active project नहीं है, ${firstName}! आज "Post Idea" दबाकर अपना पहला प्रोजेक्ट शुरू करो या Discover Projects में कोई टीम जॉइन करो। 🚀`
        }
        return `शाबाश ${firstName}! अभी कोई urgent pending task नहीं है। Workspace में जाकर अगले sprint के 2–3 नए tasks add कर दो। ✨`
      }
      return `आज का सबसे स्मार्ट प्लान (${firstName}):\n${steps.slice(0, 4).join('\n')}`
    }

    if (asksRemaining) {
      if (activeProjects.length === 0) {
        return `अभी तुम्हारा कोई active project नहीं है, इसलिए 0 pending tasks हैं। Discover Projects से टीम जॉइन करो या नया प्रोजेक्ट पोस्ट करो!`
      }
      if (stats.total === 0) {
        return `तुम्हारे ${activeProjects.length} active project(s) हैं, लेकिन अभी Workspace में एक भी task add नहीं हुआ है। हर प्रोजेक्ट के Workspace में जाकर tasks जोड़ दो ताकि exact progress track हो सके!`
      }
      const topList = pendingItems
        .slice(0, 3)
        .map((x) => `• ${x.task.title} (${x.projectTitle} — ${x.task.status === 'in_progress' ? 'In Progress' : 'To Do'})`)
        .join('\n')
      return `कुल प्रोग्रेस: ${stats.pct}% (${stats.done}/${stats.total} tasks पूरे)\nबाकी काम: ${stats.pending} tasks (${stats.inProgress} In Progress, ${stats.todo} To Do)${topList ? `\n\nअगले ज़रूरी tasks:\n${topList}` : '\n\nसारा काम पूरा हो चुका है! 🎉'}`
    }

    if (asksDeadline) {
      if (activeProjects.length === 0) {
        return `अभी कोई प्रोजेक्ट deadline active नहीं है। कोई project या hackathon join करते ही मैं तुम्हें deadline risk बता दूंगा!`
      }
      const lines = activeProjects.map((p) => {
        const pTasks = tasksByProject[p.id] ?? []
        const done = pTasks.filter((t) => t.status === 'done').length
        const pct = pTasks.length > 0 ? Math.round((done / pTasks.length) * 100) : 0
        const status = getDeadlineStatus(p, pTasks)
        const verdict =
          status.risk === 'done'
            ? 'पूरा हो चुका है ✅'
            : status.risk === 'at_risk'
              ? 'थोड़ा risk है—रोज़ 1–2 tasks पूरे करो ⚠️'
              : status.risk === 'empty'
                ? 'पहले tasks add करो 📝'
                : 'सही रफ़्तार पर है—समय से पूरा हो सकता है ✅'
        return `• ${p.title} (${p.timeline}): ${pct}% — ${verdict}`
      })
      const hackNote =
        joinedHackathons.length > 0
          ? `\n\nJoined Hackathons:\n${joinedHackathons.slice(0, 2).map((h) => `• ${h.title} — Deadline: ${h.deadline}`).join('\n')}`
          : ''
      return `Deadline अनुमान (real task progress के आधार पर):\n${lines.join('\n')}${hackNote}`
    }

    if (asksTeam) {
      if (teamBreakdown.length === 0) {
        return `अभी टीम के tasks assign नहीं हुए हैं। Workspace में जाकर tasks बनाते समय assignee name लिखो—फिर मैं तुरंत बता दूंगा कौन क्या कर रहा है!`
      }
      const lines = teamBreakdown
        .slice(0, 5)
        .map(
          (m) =>
            `• ${m.name}: ${m.inProgress} In Progress, ${m.todo} To Do, ${m.done} Done${m.activeTask ? ` (Active: "${m.activeTask}")` : ''}`,
        )
      return `टीम वर्कलोड अपडेट:\n${lines.join('\n')}`
    }

    return `${firstName}, अभी तुम्हारे पास ${activeProjects.length} active project(s), ${stats.pending} pending task(s) (${stats.pct}% done), और ${totalPendingAlerts} pending request(s) हैं। मुझसे पूछो:\n• "आज क्या करूँ?"\n• "कितना काम बाकी है?"\n• "डेडलाइन से पहले पूरा होगा?"\n• "टीम में कौन क्या कर रहा है?"`
  }

  const [messages, setMessages] = useState<MentorMessage[]>(() => [
    {
      id: 'welcome',
      role: 'mentor',
      text: `नमस्ते ${firstName}! 👋 मैं तुम्हारा CampusBuild AI Mentor हूँ। तुम्हारे real projects और tasks देखकर मदद करता हूँ। नीचे से कोई सवाल चुनो या खुद लिखकर पूछो!`,
      time: nowLabel(),
    },
  ])
  const [prompt, setPrompt] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  const askMentor = (text?: string) => {
    const q = (text ?? prompt).trim()
    if (!q) return
    const userMsg: MentorMessage = { id: `u-${Date.now()}`, role: 'user', text: q, time: nowLabel() }
    const replyMsg: MentorMessage = {
      id: `m-${Date.now() + 1}`,
      role: 'mentor',
      text: buildMentorAnswer(q),
      time: nowLabel(),
    }
    setMessages((prev) => [...prev, userMsg, replyMsg])
    if (!text) setPrompt('')
    window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50)
  }

  const totalAlerts = pendingJoinCount + pendingFriendCount + pendingProjectInviteCount + unreadMessagesCount

  return (
    <div className="mx-auto max-w-[1160px] space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cb-stat-card">
          <div className="text-[12px] font-medium" style={{ color: 'var(--cb-ink-3)' }}>
            Active Projects
          </div>
          <div className="su-display mt-1 text-[26px] font-bold">{activeProjects.length}</div>
          <div className="mt-0.5 text-[11.5px]" style={{ color: 'var(--cb-ink-3)' }}>
            {myProjects.length} owned · {joinedProjects.length} joined
          </div>
        </div>

        <div className="cb-stat-card">
          <div className="text-[12px] font-medium" style={{ color: 'var(--cb-ink-3)' }}>
            Overall Progress
          </div>
          <div className="su-display mt-1 text-[26px] font-bold" style={{ color: 'var(--cb-accent)' }}>
            {stats.pct}%
          </div>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${stats.pct}%`, background: '#2563EB' }}
            />
          </div>
        </div>

        <div className="cb-stat-card">
          <div className="text-[12px] font-medium" style={{ color: 'var(--cb-ink-3)' }}>
            Pending Tasks
          </div>
          <div className="su-display mt-1 text-[26px] font-bold" style={{ color: stats.pending > 0 ? '#d97706' : '#16a34a' }}>
            {stats.pending}
          </div>
          <div className="mt-0.5 text-[11.5px]" style={{ color: 'var(--cb-ink-3)' }}>
            {stats.inProgress} in progress · {stats.todo} to do
          </div>
        </div>

        <div className="cb-stat-card">
          <div className="text-[12px] font-medium" style={{ color: 'var(--cb-ink-3)' }}>
            Deadlines &amp; Alerts
          </div>
          <div className="su-display mt-1 text-[26px] font-bold">
            {joinedHackathons.length + totalAlerts}
          </div>
          <div className="mt-0.5 text-[11.5px]" style={{ color: 'var(--cb-ink-3)' }}>
            {joinedHackathons.length} hackathons · {totalAlerts} updates
          </div>
        </div>
      </div>

      {/* Main Split: Left (Projects + Pending + Team) | Right (AI Mentor) */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          {/* Quick Action Alerts */}
          {totalAlerts > 0 && (
            <div className="flex flex-wrap gap-2">
              {pendingProjectInviteCount > 0 && (
                <button
                  type="button"
                  onClick={() => onGoToTab('teams')}
                  className="rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold cursor-pointer"
                  style={{ background: 'rgba(99,102,241,0.12)', color: '#4338ca' }}
                >
                  🤝 {pendingProjectInviteCount} Project Invite{pendingProjectInviteCount > 1 ? 's' : ''} →
                </button>
              )}
              {pendingJoinCount > 0 && (
                <button
                  type="button"
                  onClick={() => onGoToTab('teams')}
                  className="rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold cursor-pointer"
                  style={{ background: 'rgba(37,99,235,0.12)', color: '#1D4ED8' }}
                >
                  🚀 {pendingJoinCount} Join Request{pendingJoinCount > 1 ? 's' : ''} →
                </button>
              )}
              {pendingFriendCount > 0 && (
                <button
                  type="button"
                  onClick={() => onGoToTab('teammates')}
                  className="rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold cursor-pointer"
                  style={{ background: 'rgba(22,163,74,0.12)', color: '#15803d' }}
                >
                  👋 {pendingFriendCount} Connection Request{pendingFriendCount > 1 ? 's' : ''} →
                </button>
              )}
              {unreadMessagesCount > 0 && (
                <button
                  type="button"
                  onClick={() => onGoToTab('messages')}
                  className="rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold cursor-pointer"
                  style={{ background: 'rgba(245,158,11,0.14)', color: '#b45309' }}
                >
                  💬 {unreadMessagesCount} Unread Message{unreadMessagesCount > 1 ? 's' : ''} →
                </button>
              )}
            </div>
          )}

          {/* My Projects Progress */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="su-display text-[17px] font-bold">My Projects Progress</h2>
              <button type="button" className="cb-btn-ghost" style={{ height: 32, fontSize: 12 }} onClick={onPostIdea}>
                <PlusIcon size={13} /> New Project
              </button>
            </div>

            {activeProjects.length === 0 ? (
              <div className="cb-card p-8 text-center">
                <p className="text-[14.5px] font-semibold">No active projects yet</p>
                <p className="mt-1 text-[13px]" style={{ color: 'var(--cb-ink-3)' }}>
                  Post your own idea or join a team to track live progress, deadlines, and team work here.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  <button type="button" className="cb-btn-primary" onClick={onPostIdea}>
                    <PlusIcon size={14} /> Post Idea
                  </button>
                  <button type="button" className="cb-btn-ghost" onClick={() => onGoToTab('discover')}>
                    Discover Projects
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {activeProjects.map((p) => {
                  const pTasks = tasksByProject[p.id] ?? []
                  const done = pTasks.filter((t) => t.status === 'done').length
                  const pct = pTasks.length > 0 ? Math.round((done / pTasks.length) * 100) : 0
                  const status = getDeadlineStatus(p, pTasks)
                  const nextTasks = pTasks.filter((t) => t.status !== 'done').slice(0, 2)
                  return (
                    <div key={p.id} className="cb-card p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <img
                            src={p.image || PROJECT_COVERS[0]!}
                            alt={p.title}
                            className="h-14 w-20 rounded-xl object-cover shrink-0 bg-slate-100"
                            onError={(e) => {
                              e.currentTarget.src = PROJECT_COVERS[0]!
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="su-display text-[15.5px] font-bold truncate">{p.title}</h3>
                              <span
                                className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                                style={{
                                  background: p.myRole === 'Owner' ? 'rgba(37,99,235,0.1)' : 'rgba(22,163,74,0.1)',
                                  color: p.myRole === 'Owner' ? '#1D4ED8' : '#15803d',
                                }}
                              >
                                {p.myRole}
                              </span>
                              <span
                                className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                                style={{ background: status.bg, color: status.color }}
                              >
                                {status.label}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px]" style={{ color: 'var(--cb-ink-2)' }}>
                              <span>📅 Deadline: <strong>{p.timeline}</strong></span>
                              <span>👥 {p.membersCount}/{p.maxMembers} members</span>
                              <span>✅ {done}/{pTasks.length} tasks</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            className="cb-btn-primary"
                            style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                            onClick={() => onOpenWorkspace(p)}
                          >
                            <LayersIcon size={13} /> Workspace
                          </button>
                          <button
                            type="button"
                            className="cb-btn-ghost"
                            style={{ height: 34, padding: '0 11px', fontSize: 12.5 }}
                            onClick={() => onOpenChat(p)}
                          >
                            <MessageIcon size={13} /> Chat
                          </button>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11.5px] mb-1">
                          <span style={{ color: 'var(--cb-ink-3)' }}>Progress</span>
                          <span className="font-bold" style={{ color: 'var(--cb-ink)' }}>{pct}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, background: pct === 100 ? '#16a34a' : '#2563EB' }}
                          />
                        </div>
                      </div>

                      {/* Next Pending Tasks */}
                      {nextTasks.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t flex flex-wrap gap-1.5" style={{ borderColor: 'var(--cb-line)' }}>
                          {nextTasks.map((t) => (
                            <span
                              key={t.id}
                              className="rounded-lg px-2.5 py-1 text-[11.5px] font-medium"
                              style={{ background: 'var(--cb-field)', color: 'var(--cb-ink-2)', border: '1px solid var(--cb-line)' }}
                            >
                              {t.status === 'in_progress' ? '⚡' : '⏳'} {t.title}
                              {t.assigneeName ? ` · ${t.assigneeName}` : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* Team Workload: Who is doing what */}
          <section className="cb-card p-5">
            <h2 className="su-display text-[17px] font-bold mb-1">Team Workload — Who’s Doing What</h2>
            <p className="text-[12.5px] mb-4" style={{ color: 'var(--cb-ink-3)' }}>
              Live summary of tasks assigned across all your project workspaces.
            </p>
            {teamBreakdown.length === 0 ? (
              <div className="py-5 text-center text-[13px]" style={{ color: 'var(--cb-ink-3)' }}>
                Add tasks inside any Project Workspace to see who is working on what.
              </div>
            ) : (
              <div className="space-y-2.5">
                {teamBreakdown.map((m) => (
                  <div
                    key={m.name}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5"
                    style={{ borderColor: 'var(--cb-line)', background: 'var(--cb-field)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold truncate">{m.name}</div>
                      {m.activeTask && (
                        <div className="text-[12px] truncate" style={{ color: 'var(--cb-ink-2)' }}>
                          Working on: {m.activeTask}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold shrink-0">
                      <span className="rounded-full px-2 py-0.5 bg-blue-50 text-blue-700">
                        {m.inProgress} active
                      </span>
                      <span className="rounded-full px-2 py-0.5 bg-slate-200 text-slate-700">
                        {m.todo} pending
                      </span>
                      <span className="rounded-full px-2 py-0.5 bg-emerald-50 text-emerald-700">
                        {m.done} done
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Upcoming Hackathons */}
          {joinedHackathons.length > 0 && (
            <section className="cb-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="su-display text-[17px] font-bold">Upcoming Hackathon Deadlines</h2>
                <button
                  type="button"
                  className="text-[12px] font-semibold text-[#2563EB] cursor-pointer hover:underline"
                  onClick={() => onGoToTab('hackathons')}
                >
                  View all →
                </button>
              </div>
              <div className="space-y-2">
                {joinedHackathons.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                    style={{ borderColor: 'var(--cb-line)', background: 'var(--cb-field)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold truncate">{h.title}</div>
                      <div className="text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                        {h.organizer} · {h.mode}
                      </div>
                    </div>
                    <span className="rounded-full px-2.5 py-1 text-[11px] font-bold bg-amber-50 text-amber-700 shrink-0">
                      📅 {h.deadline}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right: Built-in AI Mentor */}
        <motion.aside
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="cb-card flex flex-col xl:sticky xl:top-0 overflow-hidden"
          style={{ height: 560 }}
        >
          <div
            className="px-4 py-3.5 text-white shrink-0"
            style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1d4ed8 100%)' }}
          >
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-full bg-white/15 text-[16px]">
                🤖
              </span>
              <div>
                <div className="su-display text-[14.5px] font-bold leading-tight">AI Project Mentor</div>
                <div className="text-[11px] text-blue-100">Live insights from your real projects &amp; tasks</div>
              </div>
            </div>
          </div>

          {/* Quick-Ask Chips */}
          <div className="px-3 py-2.5 border-b flex flex-wrap gap-1.5 shrink-0" style={{ borderColor: 'var(--cb-line)', background: 'var(--cb-field)' }}>
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askMentor(q)}
                className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold bg-white border hover:border-[#2563EB] hover:text-[#2563EB] cursor-pointer transition"
                style={{ borderColor: 'var(--cb-line-2)', color: 'var(--cb-ink-2)' }}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className="max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line"
                  style={
                    m.role === 'user'
                      ? { background: '#2563EB', color: '#fff', borderBottomRightRadius: 4 }
                      : { background: '#f1f5f9', color: '#0f172a', borderBottomLeftRadius: 4 }
                  }
                >
                  {m.text}
                </div>
                <span className="mt-0.5 px-1 text-[10px]" style={{ color: 'var(--cb-ink-3)' }}>
                  {m.time}
                </span>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t flex items-center gap-2 shrink-0 bg-white" style={{ borderColor: 'var(--cb-line)' }}>
            <input
              className="cb-input"
              style={{ height: 38, fontSize: 13, borderRadius: 999 }}
              placeholder="पूछो: आज क्या करूँ?..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  askMentor()
                }
              }}
            />
            <button
              type="button"
              onClick={() => askMentor()}
              className="grid size-9 place-items-center rounded-full bg-[#2563EB] text-white shrink-0 cursor-pointer hover:bg-[#1D4ED8]"
              aria-label="Ask AI Mentor"
            >
              <SendIcon size={15} />
            </button>
          </div>
        </motion.aside>
      </div>
    </div>
  )
}
