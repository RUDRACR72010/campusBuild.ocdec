import { useRef, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, X } from './signup-flow-icons'
import { spring } from './lib/tokens'
import { BRAND } from './data'
import type { FieldId, Mode, SignupFlow } from './useSignupFlow'

const swap = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10, transition: { duration: 0.15, delay: 0 } },
  transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const },
}

/* ---- brand ------------------------------------------------------------------------------------ */

/** Geometric CampusBuild emblem (interlocking blocks symbolizing team collaboration). */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <span
      aria-hidden
      style={{
        display: 'grid',
        placeItems: 'center',
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.3),
        background: 'linear-gradient(135deg, #0F172A 0%, #1E40AF 100%)',
        boxShadow: '0 6px 14px -6px rgba(15, 23, 42, 0.45)',
        flexShrink: 0,
      }}
    >
      <svg width={Math.round(size * 0.58)} height={Math.round(size * 0.58)} viewBox="0 0 24 24" fill="none">
        <rect x="3" y="3" width="8.5" height="8.5" rx="2.5" fill="#fff" />
        <rect x="12.5" y="12.5" width="8.5" height="8.5" rx="2.5" fill="#fff" fillOpacity="0.92" />
        <rect x="12.5" y="3" width="8.5" height="8.5" rx="4.25" fill="#fff" fillOpacity="0.45" />
        <rect x="3" y="12.5" width="8.5" height="8.5" rx="2.5" fill="#fff" fillOpacity="0.65" />
      </svg>
    </span>
  )
}

/** CampusBuild brand lockup. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5" aria-label={BRAND.name}>
      <LogoMark size={30} />
      <span className="su-display text-[19px] font-bold" style={{ letterSpacing: '-0.025em', lineHeight: 1 }}>
        {BRAND.name}
      </span>
    </span>
  )
}

/** Text that rolls when it changes (crisp, no blur). */
export function RollText({ text, className, style }: { text: string; className?: string; style?: CSSProperties }) {
  return (
    <span className={`relative block overflow-hidden ${className ?? ''}`} style={style}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={text} className="block whitespace-nowrap" initial={{ y: '90%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-90%', opacity: 0, transition: { duration: 0.18, delay: 0 } }} transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}>
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

export function Spinner({ size = 18, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <motion.svg width={size} height={size} viewBox="0 0 24 24" fill="none" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} aria-hidden>
      <circle cx="12" cy="12" r="9" stroke={color} strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </motion.svg>
  )
}

export function DrawCheck({ size = 16, color = 'currentColor', width = 3, delay = 0.05 }: { size?: number; color?: string; width?: number; delay?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <motion.path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.42, delay, ease: [0.65, 0, 0.35, 1] }} />
    </svg>
  )
}

/* ---- log in / sign up switch ------------------------------------------------------------------------ */

export function ModeSwitch({ flow }: { flow: SignupFlow }) {
  const opts: { id: Mode; label: string }[] = [
    { id: 'login', label: 'Log in' },
    { id: 'signup', label: 'Sign up' },
  ]
  return (
    <div className="su-switch" role="tablist" aria-label="Log in or sign up">
      <motion.span className="su-switch__pill" initial={false} animate={{ x: flow.mode === 'login' ? 0 : '100%' }} transition={spring.snappy} />
      {opts.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={flow.mode === o.id}
          className="su-switch__opt"
          style={{ color: flow.mode === o.id ? 'var(--ink)' : 'var(--ink-3)' }}
          onClick={() => flow.handle.toggle(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---- text field ------------------------------------------------------------------------------------- */

/**
 * Floating-label field. The text is the real input's; the caret is drawn by us (a mirror span sizes
 * it), so it renders the same in every captured frame.
 */
export function Field({
  flow,
  id,
  label,
  value,
  type = 'text',
  secret,
  prefix,
  right,
  autoComplete,
  error,
}: {
  flow: SignupFlow
  id: FieldId
  label: string
  value: string
  type?: string
  secret?: boolean
  prefix?: string
  right?: ReactNode
  autoComplete?: string
  error?: string
}) {
  const focused = flow.focus === id && !flow.finale
  const up = focused || value.length > 0 || !!prefix
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div
      className="su-field"
      data-part={`field-${id}`}
      data-focus={focused ? '' : undefined}
      data-error={error ? '' : undefined}
      onPointerDown={() => {
        flow.setFocus(id)
        requestAnimationFrame(() => inputRef.current?.focus())
      }}
    >
      <motion.label
        htmlFor={`su-${id}`}
        className="su-field__label"
        initial={false}
        animate={{ y: up ? -11 : 0, scale: up ? 0.78 : 1, color: error ? 'var(--bad)' : focused ? 'var(--accent)' : 'var(--ink-3)' }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={error ?? label} className="block whitespace-nowrap" {...swap}>
            {error ?? label}
          </motion.span>
        </AnimatePresence>
      </motion.label>
      <div className="su-field__line" style={{ opacity: up ? 1 : 0 }}>
        {prefix && <span className="su-field__prefix">{prefix}</span>}
        <span className="relative flex min-w-0 flex-1 items-center">
          <input
            ref={inputRef}
            id={`su-${id}`}
            type={type}
            value={value}
            autoComplete={autoComplete}
            spellCheck={false}
            className="su-field__input"
            style={secret ? ({ WebkitTextSecurity: 'disc' } as CSSProperties) : undefined}
            onFocus={() => flow.setFocus(id)}
            onBlur={() => flow.focus === id && flow.setFocus(null)}
            onChange={(e) => flow.setValue(id, e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && flow.handle.next()}
          />
          {/* caret: a mirror of the text pushes it to the end */}
          <span aria-hidden className="su-field__mirror" style={secret ? ({ WebkitTextSecurity: 'disc' } as CSSProperties) : undefined}>
            <span style={{ visibility: 'hidden' }}>{value}</span>
            {focused && <span className="su-caret" />}
          </span>
        </span>
      </div>
      {right && <div className="su-field__right">{right}</div>}
    </div>
  )
}

/* ---- buttons ----------------------------------------------------------------------------------------- */

export function PrimaryButton({ label, busy, done, target, onClick, icon }: { label: string; busy?: boolean; done?: boolean; target?: string; onClick: () => void; icon?: ReactNode }) {
  const state = done ? 'done' : busy ? 'busy' : 'idle'
  return (
    <motion.button type="button" className="su-btn" data-state={state} onClick={onClick} whileTap={{ scale: 0.97 }} aria-busy={busy}>
      <AnimatePresence mode="popLayout" initial={false}>
        {state === 'busy' ? (
          <motion.span key="busy" className="flex items-center gap-2" {...swap}>
            <Spinner color="#fff" />
          </motion.span>
        ) : state === 'done' ? (
          <motion.span key="done" className="flex items-center gap-2" {...swap}>
            <DrawCheck size={20} color="#fff" />
          </motion.span>
        ) : (
          <motion.span key={label} className="flex items-center gap-2" {...swap}>
            {label}
            {icon}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  )
}

/* ---- stepper -------------------------------------------------------------------------------------------- */

export function Stepper({ index, labels }: { index: number; labels: string[] }) {
  return (
    <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${labels.length}, 1fr)` }} aria-label={`Step ${Math.min(index + 1, labels.length)} of ${labels.length}`}>
      {labels.map((l, i) => {
        const done = index > i
        const active = index === i
        return (
          <div key={l}>
            <div className="su-step__track">
              <motion.span className="su-step__fill" initial={false} animate={{ scaleX: done ? 1 : active ? 0.42 : 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
            </div>
            <div className="mt-2 flex h-[18px] items-center gap-1.5 text-[12.5px]" style={{ color: done || active ? 'var(--ink)' : 'var(--ink-3)', fontWeight: active ? 650 : 550 }}>
              <AnimatePresence initial={false}>
                {done && (
                  <motion.span key="ok" className="su-step__ok" initial={{ scale: 0, width: 0 }} animate={{ scale: 1, width: 16 }} exit={{ scale: 0, width: 0 }} transition={spring.bouncy}>
                    <Check size={10} strokeWidth={3.6} color="#fff" />
                  </motion.span>
                )}
              </AnimatePresence>
              {l}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ---- username ------------------------------------------------------------------------------------------- */

export function UsernameField({ flow }: { flow: SignupFlow }) {
  const s = flow.uStatus
  const status =
    s === 'checking' ? (
      <motion.span key="c" {...swap}>
        <SpinnerSmall />
      </motion.span>
    ) : s === 'taken' || s === 'invalid' ? (
      <motion.span key="x" className="su-badge su-badge--bad" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0, transition: { duration: 0.12 } }} transition={spring.bouncy}>
        <X size={12} strokeWidth={3.4} />
      </motion.span>
    ) : s === 'available' ? (
      <motion.span key="ok" className="su-badge su-badge--ok" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0, transition: { duration: 0.12 } }} transition={spring.bouncy}>
        <DrawCheck size={12} color="#fff" width={3.6} />
      </motion.span>
    ) : null
  return (
    <div data-part="username-field">
      <Field flow={flow} id="username" label="Username" value={flow.username} prefix="@" autoComplete="username" error={flow.errors.username} right={<AnimatePresence mode="popLayout">{status}</AnimatePresence>} />
    </div>
  )
}

function SpinnerSmall() {
  return <Spinner size={18} color="var(--accent)" />
}

export function UsernameStatus({ flow }: { flow: SignupFlow }) {
  const s = flow.uStatus
  const u = flow.username
  const sug = s === 'taken' ? flow.suggestions[0] : undefined
  const [text, tone] =
    s === 'checking'
      ? [`Checking @${u}…`, 'var(--ink-2)']
      : s === 'taken'
        ? [sug ? `@${u} is taken. Try` : `@${u} is taken`, 'var(--bad)']
        : s === 'available'
          ? [`Nice, @${u} is yours.`, 'var(--good-ink)']
          : s === 'invalid'
            ? ['Use letters, numbers, dots and underscores', 'var(--bad)']
            : ['3–20 characters: letters, numbers, dots, underscores', 'var(--ink-3)']
  return (
    <div className="relative h-[18px] text-[12.5px] font-medium" aria-live="polite">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={text + (sug ?? '')} className="absolute inset-x-0 flex items-center gap-1 whitespace-nowrap" style={{ color: tone }} {...swap}>
          {text}
          {sug && (
            <button type="button" className="font-semibold underline-offset-2 hover:underline" style={{ color: 'var(--accent)' }} onClick={() => flow.handle.pickSuggestion(sug)}>
              @{sug}
            </button>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/* ---- email code ------------------------------------------------------------------------------------------- */

export function OtpBoxes({ flow }: { flow: SignupFlow }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const OTP_LEN = 8
  const digits = Array.from({ length: OTP_LEN }, (_, i) => flow.code[i] ?? '')
  const focused = flow.focus === 'code' && flow.codeStatus !== 'ok'
  const active = Math.min(flow.code.length, OTP_LEN - 1)
  return (
    <div
      className="relative flex justify-between"
      data-part="otp"
      data-wrong={flow.codeStatus === 'wrong' ? '' : undefined}
      onPointerDown={() => {
        flow.setFocus('code')
        requestAnimationFrame(() => inputRef.current?.focus())
      }}
    >
      {digits.map((d, i) => (
        <div key={i} className="su-otp" data-otp-box data-active={focused && i === active ? '' : undefined} data-filled={d ? '' : undefined}>
          <AnimatePresence mode="popLayout" initial={false}>
            {d && (
              <motion.span key={d + i} className="su-display" initial={{ y: 14, opacity: 0, scale: 0.7 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.12 } }} transition={spring.bouncy}>
                {d}
              </motion.span>
            )}
          </AnimatePresence>
          {focused && i === active && !d && <span className="su-caret su-caret--otp" />}
        </div>
      ))}

      {/* Twofold-style verified check overlay (pops open as the 8 boxes fold into the center) */}
      <div
        data-otp-check
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        style={{ opacity: 0, transform: 'scale(0.5)' }}
      >
        <span
          data-otp-pulse
          style={{
            position: 'absolute',
            width: 54,
            height: 54,
            borderRadius: '50%',
            border: '2px solid #16a34a',
            opacity: 0,
          }}
        />
        <span
          className="grid place-items-center rounded-full"
          style={{
            width: 54,
            height: 54,
            background: '#16a34a',
            boxShadow: '0 10px 26px -6px rgba(22, 163, 74, 0.55)',
          }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
            <path
              data-otp-tick
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="#fff"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="24"
              strokeDashoffset="24"
            />
          </svg>
        </span>
      </div>

      <input
        ref={inputRef}
        aria-label="8-digit code"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={flow.code}
        maxLength={OTP_LEN}
        className="absolute inset-0 opacity-0"
        onFocus={() => flow.setFocus('code')}
        onChange={(e) => flow.setValue('code', e.target.value)}
      />
    </div>
  )
}

/** A mail notification drops in with the code (click it to fill the code in). */
export function MailToast({ flow, code }: { flow: SignupFlow; code: string }) {
  return (
    <AnimatePresence>
      {flow.toast && (
        <motion.button
          type="button"
          key="toast"
          className="su-toast"
          data-part="toast"
          onClick={() => {
            flow.setFocus('code')
            flow.setValue('code', code)
          }}
          initial={{ y: -120, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -40, opacity: 0, scale: 0.96, transition: { duration: 0.3, delay: 0 } }}
          transition={{ type: 'spring', visualDuration: 0.5, bounce: 0.28 }}
        >
          <LogoMark size={40} />
          <span className="min-w-0 flex-1 text-left leading-tight">
            <span className="flex items-center justify-between text-[13px] font-semibold">
              {BRAND.name}
              <span className="text-[11.5px] font-medium" style={{ color: 'var(--ink-3)' }}>
                now
              </span>
            </span>
            <span className="mt-[3px] block text-[12.5px]" style={{ color: 'var(--ink-2)' }}>
              Your verification code is{' '}
              <b className="su-display tabular-nums" style={{ color: 'var(--ink)', letterSpacing: '0.04em' }}>
                {code.slice(0, 3)} {code.slice(3)}
              </b>
            </span>
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
