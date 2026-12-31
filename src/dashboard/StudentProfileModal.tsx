import { motion } from 'motion/react'
import type { ProjectItem, TeammateItem } from './data'
import { formatCollegeDisplay, isRealCollegeName } from './matching'
import { CheckIcon, GithubIcon, LinkIcon, MessageIcon, SendIcon, VerifiedIcon, XIcon } from './icons'

interface StudentProfileModalProps {
  student: TeammateItem
  projects: ProjectItem[]
  isSameCollege: boolean
  showCollegeBadge: boolean
  isConnected: boolean
  isRequested: boolean
  canInviteToProject: boolean
  onClose: () => void
  onConnect: () => void
  onMessage: () => void
  onInviteToProject: () => void
  onOpenProject: (project: ProjectItem) => void
}

const safeExternalUrl = (raw?: string) => {
  const t = (raw || '').trim()
  if (!t) return ''
  if (/^(javascript|data|vbscript):/i.test(t)) return ''
  if (/^https?:\/\//i.test(t)) return t
  if (t.includes('://')) return ''
  return `https://${t}`
}

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0]!.toUpperCase())
    .slice(0, 2)
    .join('')

export function StudentProfileModal({
  student,
  projects,
  isSameCollege,
  showCollegeBadge,
  isConnected,
  isRequested,
  canInviteToProject,
  onClose,
  onConnect,
  onMessage,
  onInviteToProject,
  onOpenProject,
}: StudentProfileModalProps) {
  const studentProjects = projects.filter(
    (p) =>
      p.ownerHandle.toLowerCase() === student.handle.toLowerCase() ||
      p.ownerName.toLowerCase() === student.name.toLowerCase(),
  )
  const gh = safeExternalUrl(student.githubUrl)
  const li = safeExternalUrl(student.linkedinUrl)
  const pf = safeExternalUrl(student.portfolioUrl)

  return (
    <motion.div
      className="cb-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="cb-modal"
        style={{ maxWidth: 560, width: 'calc(100vw - 24px)', maxHeight: '90dvh', overflowY: 'auto' }}
        initial={{ scale: 0.94, y: 18, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, y: 10, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Banner */}
        <div
          className="relative h-24 rounded-t-[24px]"
          style={{ background: 'linear-gradient(125deg, #0f172a 0%, #1d4ed8 65%, #3b82f6 100%)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3.5 top-3.5 grid size-8 place-items-center rounded-full bg-white/90 text-slate-900 cursor-pointer hover:bg-white z-20"
            aria-label="Close profile"
          >
            <XIcon size={16} />
          </button>
        </div>

        <div className="relative px-5 sm:px-6 pb-6">
          {/* Avatar + Status */}
          <div className="-mt-10 relative z-10 flex items-end justify-between gap-3">
            <div className="rounded-full p-1 bg-white shadow-md shrink-0">
              {student.avatar ? (
                <img
                  src={student.avatar}
                  alt={student.name}
                  className="size-[72px] rounded-full object-cover"
                />
              ) : (
                <div
                  className="grid size-[72px] place-items-center rounded-full text-[22px] font-bold text-white"
                  style={{ background: 'linear-gradient(140deg, #0f172a, #2563eb)' }}
                >
                  {initialsOf(student.name) || 'S'}
                </div>
              )}
            </div>
            <span
              className="rounded-full px-3 py-1 text-[11.5px] font-semibold"
              style={{
                background: student.availability === 'Busy right now' ? 'rgba(148,163,184,0.16)' : 'rgba(22,163,74,0.1)',
                color: student.availability === 'Busy right now' ? '#475569' : '#15803d',
              }}
            >
              ● {student.availability}
            </span>
          </div>

          {/* Name & College */}
          <div className="mt-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="su-display text-[21px] font-bold">{student.name}</h2>
              <VerifiedIcon size={16} />
              {showCollegeBadge && (
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  style={
                    isSameCollege
                      ? { background: 'rgba(22,163,74,0.1)', color: '#15803d' }
                      : { background: 'rgba(99,102,241,0.1)', color: '#4338ca' }
                  }
                >
                  {isSameCollege ? 'Same College' : 'Cross-College'}
                </span>
              )}
            </div>
            <div
              className="mt-0.5 text-[13.5px] font-semibold"
              style={{ color: isRealCollegeName(student.college) ? 'var(--cb-accent)' : 'var(--cb-ink-3)' }}
            >
              {formatCollegeDisplay(student.college)}
            </div>
            <div className="text-[12.5px]" style={{ color: 'var(--cb-ink-3)' }}>
              @{student.handle} · {student.year}
            </div>
          </div>

          {/* Bio */}
          <p className="mt-4 text-[13.5px] leading-relaxed" style={{ color: 'var(--cb-ink-2)' }}>
            {student.bio}
          </p>

          {/* Skills */}
          <div className="mt-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em]" style={{ color: 'var(--cb-ink-3)' }}>
              Skills
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {student.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full px-2.5 py-1 text-[12px] font-semibold"
                  style={{ background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }}
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {/* Social Links */}
          {(gh || li || pf) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {gh && (
                <a
                  href={gh}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cb-btn-ghost"
                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                >
                  <GithubIcon size={14} /> GitHub
                </a>
              )}
              {li && (
                <a
                  href={li}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cb-btn-ghost"
                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                >
                  <LinkIcon size={14} /> LinkedIn
                </a>
              )}
              {pf && (
                <a
                  href={pf}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cb-btn-ghost"
                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                >
                  <LinkIcon size={14} /> Portfolio
                </a>
              )}
            </div>
          )}

          {/* Posted Projects */}
          {studentProjects.length > 0 && (
            <div className="mt-5">
              <div className="text-[11px] font-bold uppercase tracking-[0.06em] mb-2" style={{ color: 'var(--cb-ink-3)' }}>
                Projects ({studentProjects.length})
              </div>
              <div className="space-y-2">
                {studentProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onClose()
                      onOpenProject(p)
                    }}
                    className="w-full text-left flex items-center gap-3 p-2.5 rounded-xl border hover:bg-slate-50 transition cursor-pointer"
                    style={{ borderColor: 'var(--cb-line)' }}
                  >
                    <img
                      src={p.image}
                      alt={p.title}
                      className="h-11 w-16 rounded-lg object-cover shrink-0 bg-slate-100"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-semibold truncate">{p.title}</div>
                      <div className="text-[11.5px] truncate" style={{ color: 'var(--cb-ink-3)' }}>
                        {p.stage} · {p.membersCount}/{p.maxMembers} members
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="mt-6 pt-4 border-t flex flex-wrap items-center gap-2.5" style={{ borderColor: 'var(--cb-line)' }}>
            {isConnected ? (
              <button
                type="button"
                className="cb-btn-primary flex-1"
                style={{ background: '#16a34a' }}
                onClick={() => {
                  onClose()
                  onMessage()
                }}
              >
                <MessageIcon size={15} /> Message
              </button>
            ) : (
              <button
                type="button"
                className={`flex-1 ${isRequested ? 'cb-btn-ghost cb-btn-done' : 'cb-btn-primary'}`}
                onClick={onConnect}
              >
                {isRequested ? (
                  <>
                    <CheckIcon size={14} /> Request Sent
                  </>
                ) : (
                  'Connect'
                )}
              </button>
            )}
            {canInviteToProject && (
              <button
                type="button"
                className="cb-btn-ghost flex-1"
                onClick={() => {
                  onClose()
                  onInviteToProject()
                }}
              >
                <SendIcon size={14} /> Invite to Project
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
