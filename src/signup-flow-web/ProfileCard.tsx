import { AnimatePresence, motion } from 'motion/react'
import { BadgeCheck, Camera, Lock, Sparkles } from './signup-flow-icons'
import { spring } from './lib/tokens'
import { BRAND, PERSONA } from './data'
import { CARD_W } from './layout'
import { DrawCheck } from './parts'
import type { SignupFlow } from './useSignupFlow'

/** Letters that rise in one by one as they are typed (crisp, no blur). */
function Typed({ text }: { text: string }) {
  return (
    <>
      {Array.from(text).map((ch, i) => (
        <motion.span key={i} className="inline-block" initial={{ y: 7, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
          {ch === ' ' ? ' ' : ch}
        </motion.span>
      ))}
    </>
  )
}

function Skeleton({ w, h = 12 }: { w: number; h?: number }) {
  return <motion.span className="su-skel" style={{ width: w, height: h }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} />
}

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0]!.toUpperCase())
    .slice(0, 2)
    .join('')

/**
 * The profile card. On the sign-up panel it is a live preview: every keystroke, the photo and the
 * username land on it as they happen. After verification it becomes the account card.
 */
export function ProfileCard({ flow }: { flow: SignupFlow }) {
  const login = flow.finale === 'login'
  const activeLogin = flow.loggedInAccount ?? PERSONA
  const name = login ? activeLogin.name : flow.name
  const email = login ? activeLogin.email : flow.email
  const username = login ? activeLogin.username : flow.username
  const college = login ? activeLogin.college : flow.college
  const skills = login ? activeLogin.skills : flow.skills
  const photo = flow.cardPhoto
  const final = !!flow.finale
  const uState = login ? 'available' : flow.uStatus
  const verified = login || flow.emailVerified
  const initials = initialsOf(name)
  const handleTone = uState === 'available' ? 'var(--ink)' : uState === 'taken' || uState === 'invalid' ? 'var(--bad)' : 'var(--ink-3)'

  return (
    <div className="su-card" data-part="card" style={{ width: CARD_W }}>
      {/* cover */}
      <div className="su-card__cover">
        <span className="su-card__dots" />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={final ? 'f' : 'p'} className="su-card__tag" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6, transition: { duration: 0.15, delay: 0 } }} transition={{ duration: 0.3 }}>
            <Sparkles size={12} strokeWidth={2.4} />
            {final ? (login ? 'Builder' : 'New student') : 'Preview'}
          </motion.span>
        </AnimatePresence>
      </div>

      {/* avatar: placeholder → initials (from the name) → photo (when it lands) */}
      <div className="su-card__avatar" data-part="card-avatar">
        <AnimatePresence mode="popLayout" initial={false}>
          {photo ? (
            <motion.img key={photo} src={photo} alt="" className="size-full rounded-full object-cover" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.bouncy} />
          ) : initials ? (
            <motion.span key="ini" className="su-card__initials su-display" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0, transition: { duration: 0.15 } }} transition={spring.bouncy}>
              {initials}
            </motion.span>
          ) : (
            <motion.span key="ph" className="su-card__placeholder" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
              <Camera size={24} strokeWidth={2} />
            </motion.span>
          )}
        </AnimatePresence>
        {/* a ring pulses once when the photo lands */}
        {photo && <motion.span key={`ring-${photo}`} className="su-card__ring" initial={{ scale: 1, opacity: 0.8 }} animate={{ scale: 1.5, opacity: 0 }} transition={{ duration: 0.75, ease: 'easeOut' }} />}
        <AnimatePresence>
          {final && (
            <motion.span key="v" className="su-card__verified" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring.bouncy, delay: 0.95 }}>
              <BadgeCheck size={22} strokeWidth={2.2} fill="var(--accent)" color="#fff" />
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="su-card__body">
        <div className="su-display flex h-[28px] items-center text-[22px] leading-[28px] font-bold" style={{ letterSpacing: '-0.02em' }}>
          <AnimatePresence initial={false}>{name ? <Typed key="n" text={name} /> : <Skeleton key="s" w={170} h={16} />}</AnimatePresence>
        </div>
        <div className="mt-1 flex h-[20px] items-center gap-1.5 text-[14.5px] font-medium" style={{ color: handleTone }}>
          <AnimatePresence initial={false}>
            {username ? (
              <motion.span key="u" className="flex items-center gap-1.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <span>
                  @<Typed text={username} />
                </span>
                <AnimatePresence mode="popLayout">
                  {uState === 'available' && (
                    <motion.span key={`ok-${username}`} className="su-badge su-badge--ok su-badge--sm" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring.bouncy}>
                      <DrawCheck size={10} color="#fff" width={3.8} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.span>
            ) : (
              <Skeleton key="s" w={110} />
            )}
          </AnimatePresence>
        </div>
        <div className="mt-2.5 flex h-[18px] items-center gap-1.5 text-[12.5px]" style={{ color: 'var(--ink-3)' }}>
          <AnimatePresence initial={false}>
            {email ? (
              <motion.span key="e" className="flex items-center gap-1.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {verified ? (
                    <motion.span key="v" className="su-badge su-badge--ok su-badge--sm" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring.bouncy}>
                      <DrawCheck size={10} color="#fff" width={3.8} />
                    </motion.span>
                  ) : (
                    <motion.span key="l" className="flex" exit={{ scale: 0, transition: { duration: 0.12 } }}>
                      <Lock size={12} strokeWidth={2.4} />
                    </motion.span>
                  )}
                </AnimatePresence>
                <span style={{ color: 'var(--ink-2)' }}>
                  <Typed text={email} />
                </span>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={verified ? 'v' : 'p'} style={{ color: verified ? 'var(--good-ink)' : undefined, fontWeight: verified ? 600 : undefined }} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5, transition: { duration: 0.12 } }}>
                    {verified ? '· verified' : '· student'}
                  </motion.span>
                </AnimatePresence>
              </motion.span>
            ) : (
              <Skeleton key="s" w={190} h={10} />
            )}
          </AnimatePresence>
        </div>

        {(college || skills.length > 0) && (
          <div className="mt-3 space-y-2">
            {college && (
              <div className="truncate text-[12.5px] font-medium" style={{ color: 'var(--ink-2)' }}>
                {college}
              </div>
            )}
            {skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {skills.slice(0, 4).map((skill) => (
                  <motion.span
                    key={skill}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={spring.snappy}
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                      color: 'var(--accent)',
                    }}
                  >
                    {skill}
                  </motion.span>
                ))}
                {skills.length > 4 && (
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ color: 'var(--ink-3)', background: 'var(--field)' }}>
                    +{skills.length - 4}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <div className="su-card__stats">
          {[
            ['0', 'Projects'],
            ['0', 'Teams'],
            ['0', 'Collabs'],
          ].map(([n, l]) => (
            <div key={l}>
              <div className="su-display text-[17px] font-bold">{n}</div>
              <div className="text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
                {l}
              </div>
            </div>
          ))}
        </div>

        {/* the account card's extra row */}
        <AnimatePresence initial={false}>
          {final && (
            <motion.div key="x" className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} transition={{ height: { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.35 }, opacity: { duration: 0.3, delay: 0.55 } }}>
              <div className="flex items-center gap-2 pt-4">
                <button
                  type="button"
                  className="su-btn su-btn--sm flex-1"
                  onClick={() => flow.onOpenDashboard?.(login ? 'teammates' : 'discover')}
                >
                  {login ? 'Find teammates' : 'Explore projects'}
                </button>
                <button
                  type="button"
                  className="su-btn--ghost su-btn--sm"
                  onClick={() => flow.onOpenDashboard?.('profile')}
                >
                  Edit profile
                </button>
              </div>
              <div className="mt-2.5 text-center text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
                {login ? 'Ready to build · open team invites' : `Joined ${PERSONA.joined} · ${BRAND.domain}/@${username}`}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <span data-part="sheen" className="su-card__sheen" aria-hidden />
    </div>
  )
}
