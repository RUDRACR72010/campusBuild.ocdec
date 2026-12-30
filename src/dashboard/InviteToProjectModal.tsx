import { useState } from 'react'
import { motion } from 'motion/react'
import type { ProjectItem, TeammateItem } from './data'
import { CheckIcon, SendIcon, XIcon } from './icons'

interface InviteToProjectModalProps {
  student: TeammateItem
  myProjects: ProjectItem[]
  sentInviteKeys: string[]
  onClose: () => void
  onSendInvite: (project: ProjectItem, student: TeammateItem, note: string) => Promise<boolean>
}

export function InviteToProjectModal({
  student,
  myProjects,
  sentInviteKeys,
  onClose,
  onSendInvite,
}: InviteToProjectModalProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(myProjects[0]?.id ?? '')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const selectedProject = myProjects.find((p) => p.id === selectedProjectId) ?? myProjects[0]
  const alreadyInvited = selectedProject ? sentInviteKeys.includes(`${selectedProject.id}:${student.id}`) : false

  const submit = async () => {
    if (!selectedProject || alreadyInvited || busy) return
    setBusy(true)
    const ok = await onSendInvite(selectedProject, student, note.trim())
    setBusy(false)
    if (ok) onClose()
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
        className="cb-modal p-5 sm:p-6"
        style={{ maxWidth: 480, width: 'calc(100vw - 24px)' }}
        initial={{ scale: 0.94, y: 18, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, y: 10, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="su-display text-[19px] font-bold">Invite {student.name.split(' ')[0]}</h2>
            <p className="mt-0.5 text-[13px]" style={{ color: 'var(--cb-ink-2)' }}>
              Choose a project to invite @{student.handle} ({student.college}) to collaborate on.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Close"
          >
            <XIcon size={17} />
          </button>
        </div>

        {myProjects.length === 0 ? (
          <div className="mt-5 rounded-2xl border p-6 text-center text-[13.5px]" style={{ borderColor: 'var(--cb-line)', color: 'var(--cb-ink-3)' }}>
            You haven’t posted a project idea yet. Post an idea first so you can invite teammates!
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div>
              <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                Select Your Project
              </label>
              <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                {myProjects.map((p) => {
                  const active = selectedProject?.id === p.id
                  const sent = sentInviteKeys.includes(`${p.id}:${student.id}`)
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedProjectId(p.id)}
                      className="w-full text-left flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition"
                      style={{
                        borderColor: active ? '#2563EB' : 'var(--cb-line)',
                        background: active ? 'rgba(37,99,235,0.06)' : '#fff',
                      }}
                    >
                      <img
                        src={p.image}
                        alt={p.title}
                        className="h-10 w-14 rounded-lg object-cover shrink-0 bg-slate-100"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-semibold truncate">{p.title}</div>
                        <div className="text-[11.5px] truncate" style={{ color: 'var(--cb-ink-3)' }}>
                          {p.membersCount}/{p.maxMembers} members · {p.lookingFor.slice(0, 2).join(', ')}
                        </div>
                      </div>
                      {sent && (
                        <span className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 shrink-0">
                          Invited
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--cb-ink-2)' }}>
                Short note (optional)
              </label>
              <textarea
                className="cb-textarea"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={`Hey ${student.name.split(' ')[0]}, we’d love your ${student.skills[0] || 'skills'} on this project!`}
              />
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5">
          <button type="button" className="cb-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          {myProjects.length > 0 && (
            <button
              type="button"
              className="cb-btn-primary"
              disabled={busy || alreadyInvited}
              style={{ opacity: busy || alreadyInvited ? 0.65 : 1 }}
              onClick={() => void submit()}
            >
              {alreadyInvited ? (
                <>
                  <CheckIcon size={14} /> Already Invited
                </>
              ) : (
                <>
                  <SendIcon size={14} /> {busy ? 'Sending…' : 'Send Invitation'}
                </>
              )}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
