import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'

type Phase = 'walk-in' | 'wave' | 'walk-out' | 'push-in' | 'done'

interface BoyLoginIntroProps {
  children: ReactNode
}

/**
 * Animated student boy character that walks in, waves ("Wait a second! Let me grab the login form for you!"),
 * walks off right, then pushes the real, untouched login form into center stage ("Here is your form!").
 * Fully responsive for both desktop and mobile viewports.
 */
export function BoyLoginIntro({ children }: BoyLoginIntroProps) {
  const [phase, setPhase] = useState<Phase>('walk-in')
  const [showDoneBubble, setShowDoneBubble] = useState(false)

  useEffect(() => {
    const timers: number[] = []
    timers.push(window.setTimeout(() => setPhase('wave'), 1200))
    timers.push(window.setTimeout(() => setPhase('walk-out'), 2900))
    timers.push(window.setTimeout(() => setPhase('push-in'), 4000))
    timers.push(
      window.setTimeout(() => {
        setPhase('done')
        setShowDoneBubble(true)
      }, 5700),
    )
    timers.push(window.setTimeout(() => setShowDoneBubble(false), 8300))

    return () => {
      for (const id of timers) window.clearTimeout(id)
    }
  }, [])

  const isWalking = phase === 'walk-in' || phase === 'walk-out'
  const isPushing = phase === 'push-in'
  const isWaving = phase === 'wave'

  const formX = phase === 'push-in' || phase === 'done' ? '0%' : '115%'

  const boyAnimate = (() => {
    switch (phase) {
      case 'walk-in':
        return { x: ['-30vw', '0vw'], opacity: 1 }
      case 'wave':
        return { x: '0vw', opacity: 1 }
      case 'walk-out':
        return { x: '62vw', opacity: 1 }
      case 'push-in':
        return { x: ['62vw', '-34vw'], opacity: 1 }
      case 'done':
        return { x: '-34vw', opacity: 1 }
    }
  })()

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Real untouched login form pushed smoothly into place */}
      <motion.div
        className="h-full w-full"
        initial={{ x: '115%', opacity: 0.96 }}
        animate={{ x: formX, opacity: 1 }}
        transition={
          phase === 'push-in'
            ? { duration: 1.7, ease: [0.22, 1, 0.36, 1] }
            : { duration: 0.35, ease: 'easeOut' }
        }
      >
        {children}
      </motion.div>

      {/* Skip button during intro */}
      <AnimatePresence>
        {phase !== 'done' && (
          <motion.button
            key="skip-intro"
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setPhase('done')
              setShowDoneBubble(false)
            }}
            className="fixed bottom-4 right-4 z-[80] rounded-full bg-slate-900/80 px-3.5 py-1.5 text-[12px] font-semibold text-white backdrop-blur-sm hover:bg-slate-900 cursor-pointer shadow-lg"
          >
            Skip
          </motion.button>
        )}
      </AnimatePresence>

      {/* Student boy character overlay */}
      <AnimatePresence>
        {(phase !== 'done' || showDoneBubble) && (
          <motion.div
            key="boy-actor"
            initial={{ x: '-30vw', opacity: 1 }}
            animate={boyAnimate}
            exit={{ opacity: 0, y: 12, transition: { duration: 0.35 } }}
            transition={
              phase === 'walk-in'
                ? { duration: 1.2, ease: 'easeOut' }
                : phase === 'walk-out'
                  ? { duration: 1.05, ease: 'easeIn' }
                  : phase === 'push-in'
                    ? { duration: 1.7, ease: [0.22, 1, 0.36, 1] }
                    : { duration: 0.25 }
            }
            className="pointer-events-none fixed bottom-6 sm:bottom-10 left-1/2 z-[75] -translate-x-1/2 flex flex-col items-center"
          >
            {/* Speech Bubble */}
            <AnimatePresence mode="wait">
              {isWaving && (
                <motion.div
                  key="bubble-wait"
                  initial={{ opacity: 0, scale: 0.8, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.85, y: -4 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  className="mb-2 max-w-[240px] sm:max-w-[280px] rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-center text-[12px] sm:text-[13px] font-semibold text-slate-800 shadow-xl"
                >
                  Wait a second! Let me grab the login form for you! 👋
                </motion.div>
              )}
              {showDoneBubble && phase === 'done' && (
                <motion.div
                  key="bubble-done"
                  initial={{ opacity: 0, scale: 0.8, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.85, y: -4 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  className="mb-2 rounded-2xl border border-blue-200 bg-white px-3.5 py-2 text-center text-[12px] sm:text-[13px] font-bold text-[#1d4ed8] shadow-xl whitespace-nowrap"
                >
                  Here is your form! ✨
                </motion.div>
              )}
            </AnimatePresence>

            {/* Student Boy Character SVG (red cap, glasses, grey hoodie, blue backpack) */}
            <motion.svg
              width="92"
              height="128"
              viewBox="0 0 92 128"
              fill="none"
              className="h-[104px] w-[74px] sm:h-[128px] sm:w-[92px] drop-shadow-2xl"
              animate={
                isPushing
                  ? { rotate: 10, scaleX: -1 }
                  : phase === 'walk-out'
                    ? { rotate: 2, scaleX: 1 }
                    : { rotate: 0, scaleX: 1 }
              }
              transition={{ duration: 0.25 }}
            >
              {/* Backpack */}
              <rect x="20" y="54" width="18" height="30" rx="8" fill="#2563EB" />
              <rect x="22" y="61" width="12" height="12" rx="4" fill="#1D4ED8" />

              {/* Left leg */}
              <motion.g
                style={{ originX: '40px', originY: '86px' }}
                animate={isWalking || isPushing ? { rotate: [16, -16, 16] } : { rotate: 0 }}
                transition={{ duration: isPushing ? 0.38 : 0.45, repeat: isWalking || isPushing ? Infinity : 0 }}
              >
                <rect x="35" y="84" width="11" height="28" rx="5.5" fill="#1e293b" />
                <ellipse cx="42" cy="115" rx="9" ry="5" fill="#0f172a" />
                <path d="M34 115h14" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
              </motion.g>

              {/* Right leg */}
              <motion.g
                style={{ originX: '52px', originY: '86px' }}
                animate={isWalking || isPushing ? { rotate: [-16, 16, -16] } : { rotate: 0 }}
                transition={{ duration: isPushing ? 0.38 : 0.45, repeat: isWalking || isPushing ? Infinity : 0 }}
              >
                <rect x="47" y="84" width="11" height="28" rx="5.5" fill="#334155" />
                <ellipse cx="54" cy="115" rx="9" ry="5" fill="#0f172a" />
                <path d="M46 115h14" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
              </motion.g>

              {/* Hoodie torso */}
              <rect x="29" y="52" width="34" height="36" rx="12" fill="#475569" />
              <path d="M46 54v32" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
              <rect x="34" y="70" width="24" height="10" rx="4" fill="#334155" />

              {/* Left / Back Arm */}
              <motion.g
                style={{ originX: '31px', originY: '58px' }}
                animate={
                  isPushing
                    ? { rotate: -70 }
                    : isWalking
                      ? { rotate: [-18, 18, -18] }
                      : { rotate: 0 }
                }
                transition={{ duration: 0.45, repeat: isWalking ? Infinity : 0 }}
              >
                <rect x="24" y="55" width="10" height="26" rx="5" fill="#64748b" />
                <circle cx="29" cy="83" r="5" fill="#f1c27d" />
              </motion.g>

              {/* Head */}
              <circle cx="46" cy="34" r="18" fill="#f1c27d" />
              {/* Hair peek */}
              <path d="M29 30c2-11 32-11 34 0-5-5-29-5-34 0Z" fill="#1e293b" />
              {/* Red Cap */}
              <path d="M26 26c0-11 40-11 40 0H26Z" fill="#EF4444" />
              <rect x="26" y="23" width="44" height="6" rx="3" fill="#DC2626" />
              {/* Glasses */}
              <rect x="34" y="30" width="10" height="8" rx="3" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
              <rect x="48" y="30" width="10" height="8" rx="3" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
              <path d="M44 34h4" stroke="#0f172a" strokeWidth="2" />
              <circle cx="39" cy="34" r="1.8" fill="#0f172a" />
              <circle cx="53" cy="34" r="1.8" fill="#0f172a" />
              {/* Smile */}
              <path d="M41 43c3 3 7 3 10 0" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />

              {/* Right / Front Arm (waves or pushes!) */}
              <motion.g
                style={{ originX: '61px', originY: '58px' }}
                animate={
                  isWaving
                    ? { rotate: [-135, -160, -135, -160, -135] }
                    : isPushing
                      ? { rotate: -78 }
                      : isWalking
                        ? { rotate: [18, -18, 18] }
                        : { rotate: -10 }
                }
                transition={
                  isWaving
                    ? { duration: 1.2, repeat: Infinity }
                    : isWalking
                      ? { duration: 0.45, repeat: Infinity }
                      : { duration: 0.25 }
                }
              >
                <rect x="57" y="55" width="10" height="26" rx="5" fill="#64748b" />
                <circle cx="62" cy="83" r="5" fill="#f1c27d" />
              </motion.g>
            </motion.svg>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
