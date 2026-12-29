import { useEffect, useMemo, useState } from 'react'
import {
  adminDeleteProject,
  adminFetchSnapshot,
  type AdminSnapshot,
} from '../lib/supabaseAdmin'
import { SearchIcon, TrashIcon } from './icons'

type AdminTab = 'overview' | 'users' | 'projects' | 'requests' | 'tasks'

interface AdminPanelProps {
  onNotify: (msg: string) => void
  onProjectsChanged?: () => void
}

const fmtDate = (iso?: string) => {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })
  } catch {
    return '—'
  }
}

export function AdminPanel({ onNotify, onProjectsChanged }: AdminPanelProps) {
  const [snap, setSnap] = useState<AdminSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [subTab, setSubTab] = useState<AdminTab>('overview')
  const [query, setQuery] = useState('')

  const load = async () => {
    setLoading(true)
    const next = await adminFetchSnapshot()
    setSnap(next)
    setLoading(false)
  }

  useEffect(() => {
    void load()
  }, [])

  const q = query.trim().toLowerCase()

  const filteredUsers = useMemo(() => {
    const list = snap?.profiles ?? []
    if (!q) return list
    return list.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.college || '').toLowerCase().includes(q) ||
        (u.skills || []).some((s) => s.toLowerCase().includes(q)),
    )
  }, [snap, q])

  const filteredProjects = useMemo(() => {
    const list = snap?.projects ?? []
    if (!q) return list
    return list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.owner_name.toLowerCase().includes(q) ||
        p.college.toLowerCase().includes(q) ||
        p.stage.toLowerCase().includes(q),
    )
  }, [snap, q])

  const exportUsersCsv = () => {
    const rows = snap?.profiles ?? []
    if (rows.length === 0) return
    const header = ['Name', 'Username', 'Email', 'College', 'Year/Branch', 'Skills', 'Availability', 'GitHub', 'LinkedIn', 'Portfolio']
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const lines = [
      header.join(','),
      ...rows.map((u) =>
        [
          u.name || '',
          u.username || '',
          u.email || '',
          u.college || '',
          u.year_branch || '',
          (u.skills || []).join(' | '),
          u.availability || '',
          u.github_url || '',
          u.linkedin_url || '',
          u.portfolio_url || '',
        ]
          .map(esc)
          .join(','),
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `campusbuild-users-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    onNotify('Exported students CSV!')
  }

  const handleDeleteProject = async (id: string, title: string) => {
    if (!window.confirm(`Delete project "${title}" permanently?`)) return
    const res = await adminDeleteProject(id)
    if (!res.ok) {
      onNotify(res.error || 'Could not delete project')
      return
    }
    setSnap((prev) => (prev ? { ...prev, projects: prev.projects.filter((p) => p.id !== id) } : prev))
    onProjectsChanged?.()
    onNotify(`Deleted "${title}"`)
  }

  const profileById = useMemo(() => {
    const m = new Map<string, string>()
    for (const p of snap?.profiles ?? []) m.set(p.id, p.name || p.email || 'Student')
    return m
  }, [snap])

  const projectById = useMemo(() => {
    const m = new Map<string, string>()
    for (const p of snap?.projects ?? []) m.set(p.id, p.title)
    return m
  }, [snap])

  const topColleges = useMemo(() => {
    const counts = new Map<string, number>()
    for (const u of snap?.profiles ?? []) {
      const c = (u.college || 'Unspecified').trim()
      counts.set(c, (counts.get(c) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
  }, [snap])

  const topSkills = useMemo(() => {
    const counts = new Map<string, number>()
    for (const u of snap?.profiles ?? []) {
      for (const s of u.skills || []) counts.set(s, (counts.get(s) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
  }, [snap])

  const pendingReqs = (snap?.requests ?? []).filter((r) => r.status === 'pending').length
  const acceptedReqs = (snap?.requests ?? []).filter((r) => r.status === 'accepted').length
  const doneTasks = (snap?.tasks ?? []).filter((t) => t.status === 'done').length
  const totalTasks = (snap?.tasks ?? []).length
  const taskPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

  return (
    <div className="mx-auto max-w-[1160px] space-y-6 pb-10">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {([
            ['overview', 'Overview'],
            ['users', `Students (${snap?.profiles.length ?? 0})`],
            ['projects', `Projects (${snap?.projects.length ?? 0})`],
            ['requests', `Requests (${snap?.requests.length ?? 0})`],
            ['tasks', `Tasks (${snap?.tasks.length ?? 0})`],
          ] as [AdminTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="cb-chip"
              data-on={subTab === id ? '' : undefined}
              onClick={() => setSubTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            className="cb-btn-ghost"
            style={{ height: 34, padding: '0 13px', fontSize: 12.5 }}
            onClick={exportUsersCsv}
            disabled={!snap || snap.profiles.length === 0}
          >
            Export CSV
          </button>
          <button
            type="button"
            className="cb-btn-primary"
            style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
            onClick={() => void load()}
          >
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Warnings (e.g., if admin.sql not yet applied) */}
      {snap && snap.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12.5px] text-amber-800">
          <strong>Heads up:</strong> Some metrics returned limited access ({snap.warnings.join(' · ')}). Run{' '}
          <code>supabase/admin.sql</code> in Supabase SQL Editor for full admin visibility.
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          { label: 'Total Students', value: snap?.profiles.length ?? 0, accent: true },
          { label: 'Projects Posted', value: snap?.projects.length ?? 0 },
          { label: 'Join Requests', value: snap?.requests.length ?? 0, sub: `${pendingReqs} pending · ${acceptedReqs} accepted` },
          { label: 'Friend Invites', value: snap?.invites.length ?? 0 },
          { label: 'Chats / Messages', value: `${snap?.conversationsCount ?? 0} / ${snap?.messagesCount ?? 0}` },
          { label: 'Workspace Tasks', value: `${doneTasks}/${totalTasks}`, sub: `${taskPct}% completed` },
        ].map((card) => (
          <div key={card.label} className="cb-stat-card">
            <div className="text-[11.5px] font-medium" style={{ color: 'var(--cb-ink-3)' }}>
              {card.label}
            </div>
            <div
              className="su-display mt-1 text-[22px] font-bold"
              style={{ color: card.accent ? 'var(--cb-accent)' : 'var(--cb-ink)' }}
            >
              {loading && !snap ? '…' : card.value}
            </div>
            {card.sub && (
              <div className="mt-0.5 text-[10.5px]" style={{ color: 'var(--cb-ink-3)' }}>
                {card.sub}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Search for Users/Projects */}
      {(subTab === 'users' || subTab === 'projects') && (
        <label className="cb-search" style={{ width: '100%', maxWidth: 420 }}>
          <SearchIcon size={15} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={subTab === 'users' ? 'Search name, email, college, skills…' : 'Search project, owner, college, stage…'}
          />
        </label>
      )}

      {/* Overview Breakdown */}
      {subTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="cb-card p-5">
            <h3 className="su-display text-[16px] font-bold mb-3.5">Top Colleges</h3>
            {topColleges.length === 0 ? (
              <p className="text-[13px]" style={{ color: 'var(--cb-ink-3)' }}>No student records yet.</p>
            ) : (
              <div className="space-y-2.5">
                {topColleges.map(([college, count]) => (
                  <div key={college} className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="truncate font-medium">{college}</span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11.5px] font-bold text-[#1D4ED8] shrink-0">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="cb-card p-5">
            <h3 className="su-display text-[16px] font-bold mb-3.5">Most Common Skills</h3>
            {topSkills.length === 0 ? (
              <p className="text-[13px]" style={{ color: 'var(--cb-ink-3)' }}>No skill data yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {topSkills.map(([skill, count]) => (
                  <span
                    key={skill}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[12px] font-semibold"
                  >
                    {skill} <span className="text-[#2563EB] ml-1">{count}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Students Table */}
      {subTab === 'users' && (
        <div className="cb-card overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-[12.5px]">
            <thead className="border-b bg-slate-50 text-[11px] uppercase tracking-[0.06em]" style={{ borderColor: 'var(--cb-line)', color: 'var(--cb-ink-3)' }}>
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">College</th>
                <th className="px-4 py-3">Skills</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Links</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--cb-line)' }}>
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{u.name}</div>
                    <div className="text-[11px]" style={{ color: 'var(--cb-ink-3)' }}>@{u.username || 'student'}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{u.email || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="text-slate-800">{u.college || '—'}</div>
                    {u.year_branch && <div className="text-[11px] text-slate-400">{u.year_branch}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(u.skills || []).slice(0, 3).map((s) => (
                        <span key={s} className="rounded-full bg-blue-50 px-2 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                          {s}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-emerald-700 font-medium">{u.availability || 'Open'}</td>
                  <td className="px-4 py-3 text-[11.5px] space-x-2">
                    {u.github_url && <span className="font-semibold text-slate-700">GH</span>}
                    {u.linkedin_url && <span className="font-semibold text-blue-700">IN</span>}
                    {u.portfolio_url && <span className="font-semibold text-emerald-700">WEB</span>}
                    {!u.github_url && !u.linkedin_url && !u.portfolio_url && <span className="text-slate-300">—</span>}
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No students found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Projects Table */}
      {subTab === 'projects' && (
        <div className="cb-card overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[12.5px]">
            <thead className="border-b bg-slate-50 text-[11px] uppercase tracking-[0.06em]" style={{ borderColor: 'var(--cb-line)', color: 'var(--cb-ink-3)' }}>
              <tr>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">College</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Members</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--cb-line)' }}>
              {filteredProjects.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900">{p.title}</td>
                  <td className="px-4 py-3 text-slate-600">{p.owner_name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.college}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {p.stage}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium">{p.members_count}/{p.max_members}</td>
                  <td className="px-4 py-3 text-slate-500">{fmtDate(p.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleDeleteProject(p.id, p.title)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <TrashIcon size={13} /> Delete
                    </button>
                  </td>
                </tr>
              ))}
              {filteredProjects.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No projects found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Requests Table */}
      {subTab === 'requests' && (
        <div className="cb-card overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[12.5px]">
            <thead className="border-b bg-slate-50 text-[11px] uppercase tracking-[0.06em]" style={{ borderColor: 'var(--cb-line)', color: 'var(--cb-ink-3)' }}>
              <tr>
                <th className="px-4 py-3">Applicant</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Note</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--cb-line)' }}>
              {(snap?.requests ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium">{profileById.get(r.user_id) || r.user_id.slice(0, 8)}</td>
                  <td className="px-4 py-3">{projectById.get(r.project_id) || r.project_id}</td>
                  <td className="px-4 py-3 text-slate-500 max-w-[260px] truncate">{r.note || '—'}</td>
                  <td className="px-4 py-3">
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize"
                      style={{
                        background: r.status === 'accepted' ? 'rgba(22,163,74,0.12)' : r.status === 'declined' ? 'rgba(239,68,68,0.12)' : 'rgba(37,99,235,0.12)',
                        color: r.status === 'accepted' ? '#15803d' : r.status === 'declined' ? '#dc2626' : '#1d4ed8',
                      }}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{fmtDate(r.created_at)}</td>
                </tr>
              ))}
              {(snap?.requests ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No join requests yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tasks Table */}
      {subTab === 'tasks' && (
        <div className="cb-card overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-[12.5px]">
            <thead className="border-b bg-slate-50 text-[11px] uppercase tracking-[0.06em]" style={{ borderColor: 'var(--cb-line)', color: 'var(--cb-ink-3)' }}>
              <tr>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Assignee</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--cb-line)' }}>
              {(snap?.tasks ?? []).map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium">{t.title}</td>
                  <td className="px-4 py-3 text-slate-600">{projectById.get(t.project_id) || t.project_id}</td>
                  <td className="px-4 py-3 text-slate-600">{t.assignee_name || '—'}</td>
                  <td className="px-4 py-3 capitalize font-medium">{t.status.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-slate-500">{fmtDate(t.created_at)}</td>
                </tr>
              ))}
              {(snap?.tasks ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No workspace tasks yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
