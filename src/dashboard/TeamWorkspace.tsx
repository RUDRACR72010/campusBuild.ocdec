import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import type { ProjectItem, ProjectMilestoneItem, ProjectTaskItem } from './data'
import { PROJECT_COVERS } from './data'
import {
  dbCreateProjectMilestone,
  dbCreateProjectTask,
  dbDeleteProjectMilestone,
  dbDeleteProjectTask,
  dbFetchProjectMilestones,
  dbFetchProjectTasks,
  dbToggleProjectMilestone,
  dbUpdateProjectTaskStatus,
  dbUpdateProjectWorkspace,
} from '../lib/supabaseDb'
import { getSupabaseClient } from '../lib/supabaseClient'
import { CheckIcon, GithubIcon, LinkIcon, MessageIcon, PlusIcon, TrashIcon, XIcon } from './icons'

interface TeamWorkspaceProps {
  project: ProjectItem
  userId: string | null
  userName: string
  onClose: () => void
  onOpenChat: (project: ProjectItem) => void
  onUpdateProject: (projectId: string, patch: Partial<ProjectItem>) => void
  onNotify: (msg: string) => void
}

const STAGES: ('Idea' | 'Building' | 'Prototype')[] = ['Idea', 'Building', 'Prototype']

const COLUMNS: { id: ProjectTaskItem['status']; label: string; badgeBg: string; badgeColor: string }[] = [
  { id: 'todo', label: 'To Do', badgeBg: 'rgba(100,116,139,0.14)', badgeColor: '#475569' },
  { id: 'in_progress', label: 'In Progress', badgeBg: 'rgba(37,99,235,0.12)', badgeColor: '#1D4ED8' },
  { id: 'done', label: 'Done', badgeBg: 'rgba(22,163,74,0.12)', badgeColor: '#15803d' },
]

const localTasksKey = (projectId: string) => `cb_tasks_${projectId}`

const ensureUrl = (url: string) => {
  const t = url.trim()
  if (!t) return ''
  // Block dangerous schemes (e.g. javascript:, data:, vbscript:)
  if (/^(javascript|data|vbscript):/i.test(t)) return '#'
  if (/^https?:\/\//i.test(t)) return t
  if (t.includes('://')) return '#'
  return `https://${t}`
}

export function TeamWorkspace({
  project,
  userId,
  userName,
  onClose,
  onOpenChat,
  onUpdateProject,
  onNotify,
}: TeamWorkspaceProps) {
  const [tasks, setTasks] = useState<ProjectTaskItem[]>(() => {
    try {
      const raw = localStorage.getItem(localTasksKey(project.id))
      return raw ? (JSON.parse(raw) as ProjectTaskItem[]) : []
    } catch {
      return []
    }
  })
  const [isLiveTasks, setIsLiveTasks] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskError, setTaskError] = useState('')
  const [assignee, setAssignee] = useState(userName)
  const [githubUrl, setGithubUrl] = useState(project.githubUrl || '')
  const [figmaUrl, setFigmaUrl] = useState(project.figmaUrl || '')
  const [demoUrl, setDemoUrl] = useState(project.demoUrl || '')
  const [editingLinks, setEditingLinks] = useState(false)
  const [milestones, setMilestones] = useState<ProjectMilestoneItem[]>(() => {
    try {
      const raw = localStorage.getItem(`cb_milestones_${project.id}`)
      return raw ? (JSON.parse(raw) as ProjectMilestoneItem[]) : []
    } catch {
      return []
    }
  })
  const [msTitle, setMsTitle] = useState('')
  const [msDueDate, setMsDueDate] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(`cb_milestones_${project.id}`, JSON.stringify(milestones))
    } catch {
      /* ignore */
    }
  }, [project.id, milestones])

  useEffect(() => {
    let cancelled = false
    void dbFetchProjectMilestones(project.id).then((remote) => {
      if (cancelled || remote === null) return
      setMilestones(remote)
    })
    return () => {
      cancelled = true
    }
  }, [project.id])

  const addMilestone = () => {
    const title = msTitle.trim()
    if (!title) return
    const next: ProjectMilestoneItem = {
      id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      projectId: project.id,
      title,
      dueDate: msDueDate.trim(),
      completed: false,
      createdAt: new Date().toISOString(),
    }
    setMilestones((prev) => [...prev, next])
    setMsTitle('')
    setMsDueDate('')
    if (isLiveTasks && userId) {
      void dbCreateProjectMilestone(next, userId)
    }
    onNotify('Milestone added!')
  }

  const toggleMilestone = (id: string) => {
    const cur = milestones.find((m) => m.id === id)
    if (!cur) return
    const nextVal = !cur.completed
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, completed: nextVal } : m)))
    if (isLiveTasks) {
      void dbToggleProjectMilestone(id, nextVal)
    }
  }

  const removeMilestone = (id: string) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id))
    if (isLiveTasks) {
      void dbDeleteProjectMilestone(id)
    }
  }

  // Save local fallback copy
  useEffect(() => {
    try {
      localStorage.setItem(localTasksKey(project.id), JSON.stringify(tasks))
    } catch {
      /* ignore */
    }
  }, [project.id, tasks])

  // Load real shared tasks from Supabase
  useEffect(() => {
    let cancelled = false
    void dbFetchProjectTasks(project.id).then((remote) => {
      if (cancelled || remote === null) return
      setIsLiveTasks(true)
      setTasks(remote)
    })
    return () => {
      cancelled = true
    }
  }, [project.id])

  // Subscribe to live task updates across teammates
  useEffect(() => {
    if (!isLiveTasks) return
    const sb = getSupabaseClient()
    if (!sb) return

    const channel = sb
      .channel(`workspace-tasks-${project.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'project_tasks', filter: `project_id=eq.${project.id}` },
        () => {
          void dbFetchProjectTasks(project.id).then((remote) => {
            if (remote !== null) setTasks(remote)
          })
        },
      )
      .subscribe()

    return () => {
      void sb.removeChannel(channel)
    }
  }, [isLiveTasks, project.id])

  const progress = useMemo(() => {
    if (tasks.length === 0) return 0
    const doneCount = tasks.filter((t) => t.status === 'done').length
    return Math.round((doneCount / tasks.length) * 100)
  }, [tasks])

  const addTask = () => {
    const title = taskTitle.trim()
    if (!title) {
      setTaskError('Please type a task title first.')
      return
    }
    setTaskError('')
    const next: ProjectTaskItem = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      projectId: project.id,
      title,
      status: 'todo',
      assigneeName: assignee.trim() || userName,
      createdAt: new Date().toISOString(),
    }
    setTasks((prev) => [...prev, next])
    setTaskTitle('')
    if (isLiveTasks && userId) {
      void dbCreateProjectTask(next, userId).then(({ ok, error }) => {
        if (ok) {
          onNotify('Task added & synced live!')
        } else {
          setTaskError(error || 'Could not sync task to Supabase.')
          onNotify(`Task sync issue: ${error || 'saved locally only'}`)
        }
      })
    } else {
      onNotify('Task added locally')
    }
  }

  const moveTask = (taskId: string, status: ProjectTaskItem['status']) => {
    const prevTasks = tasks
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)))
    if (isLiveTasks) {
      void dbUpdateProjectTaskStatus(taskId, status).then((ok) => {
        if (!ok) {
          setTasks(prevTasks)
          onNotify('Could not update task status. Please try again.')
        }
      })
    }
  }

  const removeTask = (taskId: string) => {
    const prevTasks = tasks
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
    if (isLiveTasks) {
      void dbDeleteProjectTask(taskId).then((ok) => {
        if (!ok) {
          setTasks(prevTasks)
          onNotify('Could not delete task. Please try again.')
        }
      })
    }
  }

  const saveLinks = () => {
    const patch = {
      githubUrl: githubUrl.trim(),
      figmaUrl: figmaUrl.trim(),
      demoUrl: demoUrl.trim(),
    }
    onUpdateProject(project.id, patch)
    setEditingLinks(false)
    if (project.isMine) {
      void dbUpdateProjectWorkspace(project.id, {
        github_url: patch.githubUrl,
        figma_url: patch.figmaUrl,
        demo_url: patch.demoUrl,
      }).then((ok) => onNotify(ok ? 'Workspace links saved!' : 'Links updated locally'))
    } else {
      onNotify('Links updated locally (ask owner to pin permanently)')
    }
  }

  const setStage = (stage: 'Idea' | 'Building' | 'Prototype') => {
    onUpdateProject(project.id, { stage })
    if (project.isMine) {
      void dbUpdateProjectWorkspace(project.id, { stage }).then((ok) => {
        if (ok) onNotify(`Project moved to "${stage}"`)
      })
    }
  }

  return (
    <motion.div
      className="cb-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="cb-modal p-4 sm:p-6"
        style={{ maxWidth: 940, width: 'calc(100vw - 16px)', maxHeight: '92dvh', overflowY: 'auto' }}
        initial={{ scale: 0.95, y: 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, y: 10, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={project.image}
              alt={project.title}
              className="h-12 w-16 sm:h-14 sm:w-20 rounded-xl object-cover shrink-0 bg-slate-100"
              onError={(e) => { e.currentTarget.src = PROJECT_COVERS[0]! }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="su-display text-[20px] font-bold truncate">{project.title}</h2>
                <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}>
                  Team Workspace
                </span>
              </div>
              <p className="text-[12.5px] mt-0.5" style={{ color: 'var(--cb-ink-2)' }}>
                {project.college} · {project.membersCount}/{project.maxMembers} members
                {isLiveTasks ? ' · Live sync ON' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              className="cb-btn-ghost"
              style={{ height: 34, padding: '0 13px', fontSize: 12.5 }}
              onClick={() => {
                onClose()
                onOpenChat(project)
              }}
            >
              <MessageIcon size={14} /> Open Chat
            </button>
            <button
              type="button"
              onClick={onClose}
              className="grid size-8 place-items-center rounded-full hover:bg-slate-100 cursor-pointer"
              aria-label="Close workspace"
            >
              <XIcon size={18} />
            </button>
          </div>
        </div>

        {/* Stage + Progress */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--cb-line)', background: '#f8fafc' }}>
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--cb-ink-3)' }}>
              Project Stage
            </div>
            <div className="mt-2.5 flex items-center gap-2 flex-wrap">
              {STAGES.map((st) => {
                const active = project.stage === st
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={!project.isMine}
                    onClick={() => setStage(st)}
                    className="rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition cursor-pointer disabled:cursor-default"
                    style={{
                      background: active ? '#2563EB' : '#ffffff',
                      color: active ? '#ffffff' : '#475569',
                      border: active ? '1px solid #2563EB' : '1px solid rgba(15,23,42,0.1)',
                    }}
                  >
                    {st}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--cb-line)', background: '#f8fafc' }}>
            <div className="flex items-center justify-between text-[11.5px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--cb-ink-3)' }}>
              <span>Build Progress</span>
              <span style={{ color: '#1D4ED8' }}>{progress}%</span>
            </div>
            <div className="mt-3 h-2.5 w-full rounded-full overflow-hidden" style={{ background: 'rgba(15,23,42,0.08)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progress}%`, background: 'linear-gradient(90deg, #2563EB, #3b82f6)' }}
              />
            </div>
            <div className="mt-1.5 text-[12px]" style={{ color: 'var(--cb-ink-2)' }}>
              {tasks.filter((t) => t.status === 'done').length} of {tasks.length} tasks completed
            </div>
          </div>
        </div>

        {/* Pinned Project Links */}
        <div className="mt-5 rounded-2xl border p-4" style={{ borderColor: 'var(--cb-line)' }}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="su-display text-[14.5px] font-bold flex items-center gap-2">
              <LinkIcon size={15} /> Project Links
            </h3>
            {!editingLinks ? (
              <button
                type="button"
                className="text-[12px] font-semibold text-[#2563EB] cursor-pointer hover:underline"
                onClick={() => setEditingLinks(true)}
              >
                Edit links
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="text-[12px] font-semibold text-slate-500 cursor-pointer"
                  onClick={() => setEditingLinks(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="cb-btn-primary"
                  style={{ height: 28, padding: '0 12px', fontSize: 12 }}
                  onClick={saveLinks}
                >
                  Save
                </button>
              </div>
            )}
          </div>

          {editingLinks ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                className="cb-input"
                placeholder="GitHub Repo URL"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
              />
              <input
                className="cb-input"
                placeholder="Figma / Design URL"
                value={figmaUrl}
                onChange={(e) => setFigmaUrl(e.target.value)}
              />
              <input
                className="cb-input"
                placeholder="Live Demo URL"
                value={demoUrl}
                onChange={(e) => setDemoUrl(e.target.value)}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { label: 'GitHub Repo', value: githubUrl, icon: <GithubIcon size={14} /> },
                { label: 'Figma Design', value: figmaUrl, icon: <LinkIcon size={14} /> },
                { label: 'Live Demo', value: demoUrl, icon: <LinkIcon size={14} /> },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border px-3 py-2.5 text-[12.5px] flex items-center gap-2"
                  style={{ borderColor: 'var(--cb-line)', background: '#f8fafc' }}
                >
                  {item.icon}
                  <div className="min-w-0 flex-1">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em]" style={{ color: 'var(--cb-ink-3)' }}>
                      {item.label}
                    </div>
                    {item.value ? (
                      <a
                        href={ensureUrl(item.value)}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate font-semibold text-[#2563EB] hover:underline"
                      >
                        {item.value}
                      </a>
                    ) : (
                      <span style={{ color: 'var(--cb-ink-3)' }}>Not added yet</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add Task Form */}
        <div className="mt-5">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-2.5 items-end">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] mb-1" style={{ color: 'var(--cb-ink-3)' }}>
                Task Title
              </label>
              <input
                className="cb-input w-full"
                placeholder="e.g., Build Login API, Design Home Screen…"
                value={taskTitle}
                onChange={(e) => {
                  setTaskTitle(e.target.value)
                  if (taskError) setTaskError('')
                }}
                onKeyDown={(e) => e.key === 'Enter' && addTask()}
              />
            </div>
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] mb-1" style={{ color: 'var(--cb-ink-3)' }}>
                Assignee
              </label>
              <input
                className="cb-input w-full"
                placeholder="Member name"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addTask()}
              />
            </div>
            <button
              type="button"
              className="cb-btn-primary shrink-0"
              style={{ height: 42 }}
              onClick={addTask}
            >
              <PlusIcon size={15} /> Add Task
            </button>
          </div>
          {taskError && (
            <p className="mt-2 text-[12px] font-medium text-red-600">{taskError}</p>
          )}
        </div>

        {/* Kanban Task Board */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {COLUMNS.map((col) => {
            const items = tasks.filter((t) => t.status === col.id)
            return (
              <div
                key={col.id}
                className="rounded-2xl border p-3.5 min-h-[180px]"
                style={{ borderColor: 'var(--cb-line)', background: '#f8fafc' }}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="su-display text-[13.5px] font-bold">{col.label}</span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                    style={{ background: col.badgeBg, color: col.badgeColor }}
                  >
                    {items.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {items.length === 0 ? (
                    <div className="rounded-xl border border-dashed py-6 text-center text-[12px]" style={{ borderColor: 'var(--cb-line)', color: 'var(--cb-ink-3)' }}>
                      No tasks here
                    </div>
                  ) : (
                    items.map((task) => (
                      <div key={task.id} className="rounded-xl border bg-white p-3 shadow-xs" style={{ borderColor: 'var(--cb-line)' }}>
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={`text-[13px] font-medium leading-snug ${task.status === 'done' ? 'line-through text-slate-400' : ''}`}
                          >
                            {task.title}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeTask(task.id)}
                            className="text-slate-300 hover:text-red-500 cursor-pointer shrink-0"
                            aria-label="Delete task"
                          >
                            <TrashIcon size={13} />
                          </button>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--cb-ink-3)' }}>
                            {task.assigneeName || 'Unassigned'}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {task.status === 'todo' && (
                              <button
                                type="button"
                                className="rounded-lg px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8] bg-blue-50 hover:bg-blue-100 cursor-pointer"
                                onClick={() => moveTask(task.id, 'in_progress')}
                              >
                                Start
                              </button>
                            )}
                            {task.status === 'in_progress' && (
                              <button
                                type="button"
                                className="rounded-lg px-2 py-0.5 text-[11px] font-semibold text-[#15803d] bg-emerald-50 hover:bg-emerald-100 cursor-pointer flex items-center gap-1"
                                onClick={() => moveTask(task.id, 'done')}
                              >
                                <CheckIcon size={11} /> Done
                              </button>
                            )}
                            {task.status === 'done' && (
                              <button
                                type="button"
                                className="rounded-lg px-2 py-0.5 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                                onClick={() => moveTask(task.id, 'todo')}
                              >
                                Reopen
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Project Milestones */}
        <div className="mt-6 pt-5 border-t" style={{ borderColor: 'var(--cb-line)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="su-display text-[15.5px] font-bold">Milestones &amp; Due Dates</h3>
              <p className="text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                {milestones.filter((m) => m.completed).length}/{milestones.length} completed
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px_auto] gap-2 mb-3">
            <input
              className="cb-input"
              style={{ height: 36, fontSize: 13 }}
              placeholder="Add milestone (e.g., Beta Launch)"
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addMilestone()}
            />
            <input
              type="date"
              className="cb-input"
              style={{ height: 36, fontSize: 12.5 }}
              value={msDueDate}
              onChange={(e) => setMsDueDate(e.target.value)}
            />
            <button type="button" className="cb-btn-ghost justify-center" style={{ height: 36, fontSize: 12.5 }} onClick={addMilestone}>
              <PlusIcon size={13} /> Add Milestone
            </button>
          </div>

          {milestones.length > 0 && (
            <div className="space-y-2">
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 bg-white"
                  style={{ borderColor: 'var(--cb-line)' }}
                >
                  <button
                    type="button"
                    onClick={() => toggleMilestone(m.id)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className="grid size-5 place-items-center rounded-md border shrink-0 transition"
                      style={{
                        background: m.completed ? '#16a34a' : '#fff',
                        borderColor: m.completed ? '#16a34a' : 'var(--cb-line-2)',
                        color: '#fff',
                      }}
                    >
                      {m.completed && <CheckIcon size={11} />}
                    </span>
                    <span className={`text-[13px] font-semibold truncate ${m.completed ? 'line-through text-slate-400' : ''}`}>
                      {m.title}
                    </span>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    {m.dueDate && (
                      <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600">
                        📅 {m.dueDate}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeMilestone(m.id)}
                      className="text-slate-300 hover:text-red-500 cursor-pointer"
                      aria-label="Delete milestone"
                    >
                      <TrashIcon size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
