import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import boyWave from '../signup-flow-web/assets/boy-wave.jpg'
import boyPush from '../signup-flow-web/assets/boy-push.jpg'
import boyPresent from '../signup-flow-web/assets/boy-present.jpg'

type Phase = 'walk-in' | 'wave' | 'walk-out' | 'push-in' | 'done'

interface BoyLoginIntroProps {
  children: ReactNode
}

/**
 * 3D Pixar-style student boy animation that walks in, waves, runs off right,
 * pushes your untouched Login Form smoothly into center stage with a glowing
 * blue outline, presents it ("Here is your form!"), and fades out cleanly.
 * Fully responsive for both desktop and mobile viewports.
 */
export function BoyLoginIntro({ children }: BoyLoginIntroProps) {
  const [phase, setPhase] = useState<Phase>('walk-in')
  const [showDoneBubble, setShowDoneBubble] = useState(false)

  useEffect(() => {
    const timers: number[] = []
    timers.push(window.setTimeout(() => setPhase('wave'), 1200))
    timers.push(window.setTimeout(() => setPhase('walk-out'), 2900))
    timers.push(window.setTimeout(() => setPhase('push-in'), 3950))
    timers.push(
      window.setTimeout(() => {
        setPhase('done')
        setShowDoneBubble(true)
      }, 5700),
    )
    timers.push(window.setTimeout(() => setShowDoneBubble(false), 8400))

    return () => {
      for (const id of timers) window.clearTimeout(id)
    }
  }, [])

  const isWaving = phase === 'wave'
  const isPushing = phase === 'push-in'
  const isWalking = phase === 'walk-in' || phase === 'walk-out'

  const formX = phase === 'push-in' || phase === 'done' ? '0%' : '115%'

  const currentImg = (() => {
    if (phase === 'push-in' || phase === 'walk-out') return boyPush
    if (phase === 'done') return boyPresent
    return boyWave
  })()

  const boyAnimate = (() => {
    switch (phase) {
      case 'walk-in':
        return { x: ['-32vw', '0vw'], opacity: 1 }
      case 'wave':
        return { x: '0vw', opacity: 1 }
      case 'walk-out':
        return { x: '62vw', opacity: 1 }
      case 'push-in':
        return { x: ['62vw', '-32vw'], opacity: 1 }
      case 'done':
        return { x: '-32vw', opacity: 1 }
    }
  })()

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Real untouched login form pushed smoothly into place with glowing blue outline during intro */}
      <motion.div
        className="h-full w-full transition-shadow duration-500"
        initial={{ x: '115%', opacity: 0.96 }}
        animate={{ x: formX, opacity: 1 }}
        transition={
          phase === 'push-in'
            ? { duration: 1.75, ease: [0.22, 1, 0.36, 1] }
            : { duration: 0.35, ease: 'easeOut' }
        }
        style={{
          boxShadow: isPushing
            ? 'inset 0 0 0 3px rgba(59, 130, 246, 0.85), 0 0 42px rgba(37, 99, 235, 0.35)'
            : 'none',
        }}
      >
        {children}
      </motion.div>

      {/* Subtle Skip button during intro */}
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

      {/* 3D Student Boy Character Overlay */}
      <AnimatePresence>
        {(phase !== 'done' || showDoneBubble) && (
          <motion.div
            key="boy-actor"
            initial={{ x: '-32vw', opacity: 1 }}
            animate={boyAnimate}
            exit={{ opacity: 0, y: 14, transition: { duration: 0.38 } }}
            transition={
              phase === 'walk-in'
                ? { duration: 1.2, ease: 'easeOut' }
                : phase === 'walk-out'
                  ? { duration: 1.0, ease: 'easeIn' }
                  : phase === 'push-in'
                    ? { duration: 1.75, ease: [0.22, 1, 0.36, 1] }
                    : { duration: 0.25 }
            }
            className="pointer-events-none fixed bottom-4 sm:bottom-8 left-1/2 z-[75] -translate-x-1/2 flex flex-col items-center"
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
                  className="mb-1.5 max-w-[240px] sm:max-w-[290px] rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-center text-[12px] sm:text-[13px] font-semibold text-slate-800 shadow-xl"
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
                  className="mb-1.5 rounded-2xl border border-blue-200 bg-white px-3.5 py-2 text-center text-[12px] sm:text-[13px] font-bold text-[#1d4ed8] shadow-xl whitespace-nowrap"
                >
                  Here is your form! ✨
                </motion.div>
              )}
            </AnimatePresence>

            {/* 3D Rendered Character Image (multiply blends pure white background seamlessly) */}
            <motion.div
              animate={
                isWalking
                  ? { y: [0, -10, 0, -10, 0] }
                  : isPushing
                    ? { y: [0, -5, 0], x: [0, 3, 0] }
                    : { y: [0, -3, 0] }
              }
              transition={{
                duration: isWalking ? 0.8 : isPushing ? 0.45 : 2.2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="relative"
            >
              <img
                src={currentImg}
                alt="CampusBuild student guide"
                draggable={false}
                className="h-[148px] w-[148px] sm:h-[200px] sm:w-[200px] object-contain select-none"
                style={{
                  mixBlendMode: 'multiply',
                  transform: phase === 'push-in' || phase === 'walk-out' ? 'scaleX(-1)' : 'none',
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
