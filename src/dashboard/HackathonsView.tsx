import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { HackathonItem } from './data'
import { CheckIcon, LinkIcon, PlusIcon, XIcon } from './icons'

interface HackathonsViewProps {
  hackathons: HackathonItem[]
  registeredIds: string[]
  registrationCounts: Record<string, number>
  onToggleRegister: (hackathonId: string) => void
  onCreateHackathon: (item: Omit<HackathonItem, 'id' | 'createdAt' | 'isMine'>) => Promise<boolean>
  onFindTeammates: () => void
}

const MODES: ('All' | HackathonItem['mode'])[] = ['All', 'Online', 'Hybrid', 'In-Person']

const formatDeadline = (raw?: string) => {
  const clean = (raw || '').trim()
  if (!clean || clean.toLowerCase() === 'open') return 'Open'
  if (/\b20\d{2}\b/.test(clean)) return clean
  return `${clean} 2027`
}

const DEFAULT_EVENT_LINKS: Record<string, string> = {
  'seed-h1': 'https://sih.gov.in',
  'seed-h2': 'https://hackcbs.tech',
  'seed-h3': 'https://gdg.community.dev',
  'seed-h4': 'https://hacknitr.com',
  'seed-h5': 'https://unstop.com/hackathons',
  'seed-h6': 'https://www.ecell.in',
  'seed-h7': 'https://ctftime.org',
  'seed-h8': 'https://devfolio.co/hackathons',
}

const safeExternalUrl = (raw?: string) => {
  const t = (raw || '').trim()
  if (!t) return ''
  if (/^(javascript|data|vbscript):/i.test(t)) return ''
  if (/^https?:\/\//i.test(t)) return t
  if (t.includes('://')) return ''
  return `https://${t}`
}

export function HackathonsView({
  hackathons,
  registeredIds,
  registrationCounts,
  onToggleRegister,
  onCreateHackathon,
  onFindTeammates,
}: HackathonsViewProps) {
  const [modeFilter, setModeFilter] = useState<'All' | HackathonItem['mode']>('All')
  const [showSavedOnly, setShowSavedOnly] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [busy, setBusy] = useState(false)

  // Post hackathon form
  const [title, setTitle] = useState('')
  const [organizer, setOrganizer] = useState('')
  const [mode, setMode] = useState<HackathonItem['mode']>('Online')
  const [location, setLocation] = useState('Remote')
  const [prizePool, setPrizePool] = useState('')
  const [deadline, setDeadline] = useState('')
  const [maxTeamSize, setMaxTeamSize] = useState(4)
  const [description, setDescription] = useState('')
  const [registerUrl, setRegisterUrl] = useState('')

  const filtered = useMemo(
    () =>
      hackathons.filter((h) => {
        if (modeFilter !== 'All' && h.mode !== modeFilter) return false
        if (showSavedOnly && !registeredIds.includes(h.id)) return false
        return true
      }),
    [hackathons, modeFilter, showSavedOnly, registeredIds],
  )

  const submit = async () => {
    if (title.trim().length < 3 || busy) return
    setBusy(true)
    const ok = await onCreateHackathon({
      title: title.trim(),
      organizer: organizer.trim() || 'Student Community',
      mode,
      location: location.trim() || (mode === 'Online' ? 'Remote' : 'Campus'),
      prizePool: prizePool.trim(),
      deadline: deadline.trim() || 'Open',
      maxTeamSize,
      description: description.trim(),
      registerUrl: registerUrl.trim(),
    })
    setBusy(false)
    if (ok) {
      setTitle('')
      setOrganizer('')
      setMode('Online')
      setLocation('Remote')
      setPrizePool('')
      setDeadline('')
      setMaxTeamSize(4)
      setDescription('')
      setRegisterUrl('')
      setShowCreate(false)
    }
  }

  return (
    <div className="mx-auto max-w-[1160px]">
      {/* Stats + Post Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap items-center gap-2">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              className="cb-chip"
              data-on={modeFilter === m && !showSavedOnly ? '' : undefined}
              onClick={() => {
                setShowSavedOnly(false)
                setModeFilter(m)
              }}
            >
              {m}
            </button>
          ))}
          <button
            type="button"
            className="cb-chip"
            data-on={showSavedOnly ? '' : undefined}
            onClick={() => setShowSavedOnly((v) => !v)}
          >
            Joined ({registeredIds.length})
          </button>
        </div>

        <button type="button" className="cb-btn-primary" onClick={() => setShowCreate(true)}>
          <PlusIcon size={15} /> Post Hackathon
        </button>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="cb-card p-10 text-center">
          <div className="text-[28px] mb-2">🏆</div>
          <p className="text-[15px] font-semibold" style={{ color: 'var(--cb-ink)' }}>
            {showSavedOnly ? 'You haven’t joined any hackathons yet.' : 'No hackathons posted yet.'}
          </p>
          <p className="mt-1 text-[13px]" style={{ color: 'var(--cb-ink-3)' }}>
            {showSavedOnly
              ? 'Browse all upcoming hackathons and click Join to start forming your team!'
              : 'Share an upcoming college or online hackathon so students can team up across campuses!'}
          </p>
          {showSavedOnly ? (
            <button
              type="button"
              className="cb-btn-primary mt-4"
              onClick={() => {
                setShowSavedOnly(false)
                setModeFilter('All')
              }}
            >
              Browse All Hackathons
            </button>
          ) : (
            <button type="button" className="cb-btn-primary mt-4" onClick={() => setShowCreate(true)}>
              <PlusIcon size={15} /> Post First Hackathon
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((h) => {
            const joined = registeredIds.includes(h.id)
            const count = registrationCounts[h.id] ?? (joined ? 1 : 0)
            const extUrl = safeExternalUrl(h.registerUrl || DEFAULT_EVENT_LINKS[h.id])
            return (
              <div key={h.id} className="cb-card p-5 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={
                      h.mode === 'Online'
                        ? { background: 'rgba(37,99,235,0.1)', color: '#1D4ED8' }
                        : h.mode === 'Hybrid'
                          ? { background: 'rgba(99,102,241,0.1)', color: '#4338ca' }
                          : { background: 'rgba(22,163,74,0.1)', color: '#15803d' }
                    }
                  >
                    {h.mode} · {h.location}
                  </span>
                </div>

                <h3 className="su-display mt-3 text-[18px] font-bold leading-snug">{h.title}</h3>
                <div className="mt-1 text-[12.5px] font-semibold" style={{ color: 'var(--cb-accent)' }}>
                  {h.organizer}
                </div>

                {h.description && (
                  <p className="mt-2.5 text-[13.5px] leading-relaxed line-clamp-3" style={{ color: 'var(--cb-ink-2)' }}>
                    {h.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3 text-[12px]" style={{ color: 'var(--cb-ink-3)' }}>
                  <span>📅 Deadline: <strong style={{ color: 'var(--cb-ink)' }}>{formatDeadline(h.deadline)}</strong></span>
                  <span>👥 Team ≤ {h.maxTeamSize}</span>
                </div>

                <div className="mt-auto pt-4 mt-4 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--cb-line)' }}>
                  <span className="text-[12px] font-medium" style={{ color: 'var(--cb-ink-2)' }}>
                    {count} {count === 1 ? 'builder' : 'builders'} interested
                  </span>
                  <div className="flex items-center gap-1.5">
                    {extUrl && (
                      <a
                        href={extUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cb-btn-ghost"
                        style={{ height: 34, padding: '0 10px', fontSize: 12 }}
                        title="Official link"
                      >
                        <LinkIcon size={13} />
                      </a>
                    )}
                    <button
                      type="button"
                      className="cb-btn-ghost"
                      style={{ height: 34, padding: '0 10px', fontSize: 12 }}
                      onClick={onFindTeammates}
                    >
                      Find Team
                    </button>
                    <button
                      type="button"
                      className={joined ? 'cb-btn-ghost cb-btn-done' : 'cb-btn-primary'}
                      style={{ height: 34, padding: '0 13px', fontSize: 12.5 }}
                      onClick={() => onToggleRegister(h.id)}
                    >
                      {joined ? (
                        <>
                          <CheckIcon size={13} /> Joined
                        </>
                      ) : (
                        'Join'
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Post Hackathon Modal */}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            className="cb-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCreate(false)}
          >
            <motion.div
              className="cb-modal p-5 sm:p-6"
              style={{ maxWidth: 520, width: 'calc(100vw - 24px)' }}
              initial={{ scale: 0.94, y: 18, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 10, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="su-display text-[20px] font-bold">Post a Hackathon</h2>
                  <p className="text-[13px]" style={{ color: 'var(--cb-ink-2)' }}>
                    Help students discover events and form cross-college teams.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="grid size-8 place-items-center rounded-full hover:bg-slate-100 cursor-pointer"
                  aria-label="Close"
                >
                  <XIcon size={17} />
                </button>
              </div>

              <div className="mt-5 space-y-3.5">
                <input
                  className="cb-input"
                  placeholder="Hackathon name (e.g., Smart India Hackathon 2026)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    className="cb-input"
                    placeholder="Organizer / College"
                    value={organizer}
                    onChange={(e) => setOrganizer(e.target.value)}
                  />
                  <select
                    className="cb-input"
                    value={mode}
                    onChange={(e) => setMode(e.target.value as HackathonItem['mode'])}
                  >
                    <option value="Online">Online</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="In-Person">In-Person</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    className="cb-input"
                    placeholder="Location / City"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                  <input
                    className="cb-input"
                    placeholder="Prize pool (e.g. ₹1L)"
                    value={prizePool}
                    onChange={(e) => setPrizePool(e.target.value)}
                  />
                  <input
                    className="cb-input"
                    placeholder="Deadline (e.g. 20 Jan)"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </div>
                <textarea
                  className="cb-textarea"
                  rows={3}
                  placeholder="Tracks, theme, or team requirements..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    className="cb-input"
                    placeholder="Registration URL (optional)"
                    value={registerUrl}
                    onChange={(e) => setRegisterUrl(e.target.value)}
                  />
                  <input
                    type="number"
                    min={1}
                    max={10}
                    className="cb-input"
                    placeholder="Max team size"
                    value={maxTeamSize}
                    onChange={(e) => setMaxTeamSize(Math.max(1, Math.min(10, Number(e.target.value) || 4)))}
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2.5">
                <button type="button" className="cb-btn-ghost" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="cb-btn-primary"
                  disabled={busy || title.trim().length < 3}
                  style={{ opacity: busy || title.trim().length < 3 ? 0.6 : 1 }}
                  onClick={() => void submit()}
                >
                  {busy ? 'Posting…' : 'Publish Hackathon'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
