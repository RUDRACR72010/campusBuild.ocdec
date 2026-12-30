import './web.css'
import { useRef, type CSSProperties, type Ref } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Camera, Check, Eye, EyeOff, ImagePlus, MailCheck, UploadCloud } from './signup-flow-icons'
import { spring } from './lib/tokens'
import { AVATARS, BRAND, SKILLS } from './data'
import { COL_W, COL_X, PAGE_H, PAGE_W } from './layout'
import { Panel } from './Panel'
import { PhotoEditor } from './Editor'
import { Field, Logo, MailToast, ModeSwitch, OtpBoxes, PrimaryButton, RollText, Stepper, UsernameField, UsernameStatus } from './parts'
import { CODE, IS_REAL_AUTH } from './service'
import { ForgotPasswordPanel } from './ForgotPasswordPanel'
import { supabaseSignInWithGitHub, supabaseSignInWithGoogle } from '../lib/supabaseAuth'
import { STEP_LABELS, useSignupFlow, type AccountResult, type SignupFlow, type SignupHandle } from './useSignupFlow'

export interface SignupFlowWebProps {
  ref?: Ref<SignupHandle>
  theme?: 'light' | 'dark'
  accent?: string
  particles?: boolean
  /** Called once an account is created (sign up) or opened (log in). */
  onAccount?: (account: AccountResult, via: 'signup' | 'login') => void
  /** Called when the user clicks Explore projects / Find teammates / Edit profile on the welcome card. */
  onOpenDashboard?: (tab: 'discover' | 'teammates' | 'messages' | 'profile') => void
}

const TITLES = {
  details: ['Create your account', `Join ${BRAND.members} students building real projects.`],
  verify: ['Verify your email', ''],
  photo: ['Build your profile', 'Add your college, skills, and a photo.'],
} as const

/**
 * Desktop log-in / sign-up page for CampusBuild.
 * A gradient stage panel slides between Log in and Sign up; while signing up it shows the
 * student's builder profile card being built live.
 */
export function SignupFlowWeb({ ref, theme = 'light', accent = '#2563EB', particles = true, onAccount, onOpenDashboard }: SignupFlowWebProps) {
  const flow = useSignupFlow({ ref, particles, onAccount, onOpenDashboard })
  const covered = (m: 'login' | 'signup') => flow.mode !== m || !!flow.finale

  return (
    <div
      ref={flow.rootRef}
      className="su-root"
      data-theme={theme}
      style={{ '--accent': accent, width: PAGE_W, height: PAGE_H } as CSSProperties}
      role="group"
      aria-label={`${BRAND.name}: log in or create an account`}
    >
      <LoginForm flow={flow} inert={covered('login')} />
      <SignupForm flow={flow} inert={covered('signup')} />
      <Panel flow={flow} />
      <MailToast flow={flow} code={CODE} />
      <PhotoEditor flow={flow} />
      <div data-part="flight" aria-hidden className="pointer-events-none absolute inset-0" style={{ zIndex: 60 }}>
        {flow.carry && (
          <div data-part="carry" className="su-carry" style={{ visibility: 'hidden' }}>
            <img src={flow.carry.src} alt="" draggable={false} />
            <span>{flow.carry.name}</span>
          </div>
        )}
      </div>
      <div className="su-sr" aria-live="polite">
        {flow.announce}
      </div>
    </div>
  )
}

/* ---- log in ------------------------------------------------------------------------------------------ */

function LoginForm({ flow, inert }: { flow: SignupFlow; inert: boolean }) {
  const wrong = flow.loginStatus === 'wrong'
  return (
    <div data-form="login" className="su-form" style={{ left: COL_X.login, width: COL_W }} inert={inert}>
      <div data-rise className="flex h-8 items-center justify-between">
        <Logo />
      </div>
      <div data-rise className="mt-10">
        <h1 className="su-display text-[32px] leading-[38px] font-bold">Welcome back</h1>
        <p className="mt-1.5 text-[14.5px]" style={{ color: 'var(--ink-2)' }}>
          Log in to find teammates and ship real projects.
        </p>
      </div>
      <div data-rise className="mt-6">
        <ModeSwitch flow={flow} />
      </div>
      <div data-rise className="mt-5">
        <Field flow={flow} id="login-email" label="Email" value={flow.loginEmail} type="email" autoComplete="email" error={flow.errors['login-email']} />
      </div>
      <div data-rise className="mt-3">
        <Field
          flow={flow}
          id="login-password"
          label="Password"
          value={flow.loginPassword}
          secret={!flow.showPassword}
          autoComplete="current-password"
          error={flow.errors['login-password'] ?? (wrong ? 'That email or password doesn’t match' : undefined)}
          right={
            <button
              type="button"
              className="su-icon-btn"
              aria-label={flow.showPassword ? 'Hide password' : 'Show password'}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => flow.handle.toggleShowPassword()}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={flow.showPassword ? 'off' : 'on'}
                  className="flex"
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.1 } }}
                  transition={spring.snappy}
                >
                  {flow.showPassword ? <EyeOff size={18} strokeWidth={2.1} /> : <Eye size={18} strokeWidth={2.1} />}
                </motion.span>
              </AnimatePresence>
            </button>
          }
        />
      </div>
      <div data-rise className="mt-4 flex items-center justify-between text-[13px]">
        <button
          type="button"
          className="flex items-center gap-2 cursor-pointer"
          style={{ color: 'var(--ink-2)' }}
          onClick={() => flow.handle.toggleKeepLoggedIn()}
        >
          <span
            className="su-check"
            style={
              flow.keepLoggedIn
                ? undefined
                : { background: 'var(--field)', boxShadow: 'inset 0 0 0 1.5px var(--line-2)' }
            }
          >
            {flow.keepLoggedIn && <Check size={11} strokeWidth={3.4} color="#fff" />}
          </span>
          Keep me logged in
        </button>
        <button
          type="button"
          className="font-semibold cursor-pointer disabled:opacity-60"
          style={{ color: 'var(--accent)' }}
          disabled={flow.forgotStatus === 'sending'}
          onClick={flow.forgotPassword}
        >
          {flow.forgotStatus === 'sending' ? 'Sending…' : 'Forgot password?'}
        </button>
      </div>
      <AnimatePresence>
        {flow.forgotStatus === 'sent' && (
          <ForgotPasswordPanel
            email={flow.loginEmail.trim()}
            onDone={() => {
              flow.setValue('login-password', '')
              flow.resetForgot('Password updated! You can now log in with your new password.')
            }}
            onCancel={() => flow.resetForgot('')}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {flow.forgotMsg && flow.forgotStatus !== 'sent' && (
          <motion.div
            key="forgot-msg"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-3 rounded-xl px-3.5 py-2.5 text-[12.5px] font-medium leading-snug"
            style={
              flow.forgotStatus === 'error'
                ? { background: 'rgba(229,72,77,0.1)', color: '#dc2626', border: '1px solid rgba(229,72,77,0.22)' }
                : { background: 'rgba(22,163,74,0.1)', color: '#15803d', border: '1px solid rgba(22,163,74,0.22)' }
            }
          >
            {flow.forgotMsg}
          </motion.div>
        )}
      </AnimatePresence>
      <div data-rise className="mt-5">
        <PrimaryButton label="Log in" busy={flow.loginStatus === 'loading'} done={flow.loginStatus === 'ok'} target="login" onClick={flow.handle.next} />
      </div>
      <div data-rise className="su-divider mt-4">
        <span>or</span>
      </div>
      <div data-rise className="mt-4 space-y-2.5">
        <button
          type="button"
          className="su-btn--ghost w-full"
          onClick={() => {
            if (IS_REAL_AUTH) {
              supabaseSignInWithGoogle()
            } else {
              window.alert('Add your Supabase keys in .env and enable Google in Supabase Authentication -> Providers.')
            }
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          Continue with Google
        </button>
        <button
          type="button"
          className="su-btn--ghost w-full"
          onClick={() => {
            if (IS_REAL_AUTH) {
              supabaseSignInWithGitHub()
            } else {
              window.alert('Add your Supabase keys in .env and enable GitHub in Supabase Authentication -> Providers.')
            }
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="#0f172a" aria-hidden>
            <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
          </svg>
          Continue with GitHub
        </button>
      </div>
      <div data-rise className="su-form__foot">
        New to {BRAND.name}?{' '}
        <button type="button" className="font-semibold cursor-pointer" style={{ color: 'var(--accent)' }} onClick={() => flow.handle.toggle('signup')}>
          Create an account
        </button>
      </div>
    </div>
  )
}

/* ---- sign up --------------------------------------------------------------------------------------------- */

function SignupForm({ flow, inert }: { flow: SignupFlow; inert: boolean }) {
  const [title, sub] = TITLES[flow.step]
  const subtitle = flow.step === 'verify' ? `Enter the code we sent to ${flow.email || 'your college email'}` : sub
  const stepLabel = flow.step === 'photo' ? 'Last step' : `Step ${flow.stepIndex + 1} of 3`
  return (
    <div data-form="signup" className="su-form" style={{ left: COL_X.signup, width: COL_W }} inert={inert}>
      <div data-rise className="flex h-8 items-center justify-between">
        <Logo />
        <RollText text={stepLabel} className="h-[18px] text-[12.5px] leading-[18px] font-semibold" style={{ color: 'var(--ink-3)' }} />
      </div>
      <div data-rise className="mt-9">
        <RollText text={title} className="su-display h-[38px] text-[32px] leading-[38px] font-bold" />
        <RollText text={subtitle} className="mt-1.5 h-[21px] text-[14.5px] leading-[21px]" style={{ color: 'var(--ink-2)' }} />
      </div>
      <div data-rise className="mt-5">
        <ModeSwitch flow={flow} />
      </div>
      <div data-rise className="mt-4">
        <Stepper index={flow.stepIndex} labels={STEP_LABELS} />
      </div>

      <div className="relative mt-4" style={{ height: 374 }}>
        <DetailsStep flow={flow} />
        <VerifyStep flow={flow} />
        <ProfileStep flow={flow} />
      </div>

      <div data-rise className="su-form__foot">
        Already have an account?{' '}
        <button type="button" className="font-semibold cursor-pointer" style={{ color: 'var(--accent)' }} onClick={() => flow.handle.toggle('login')}>
          Log in
        </button>
      </div>
    </div>
  )
}

/** A step pane. Visibility is owned by the choreography (only "details" starts visible). */
function Pane({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <div data-step={id} className="absolute inset-0" style={id === 'details' ? undefined : { visibility: 'hidden', opacity: 0 }}>
      {children}
    </div>
  )
}

function DetailsStep({ flow }: { flow: SignupFlow }) {
  return (
    <Pane id="details">
      <div data-rise>
        <Field flow={flow} id="name" label="Full name" value={flow.name} autoComplete="name" error={flow.errors.name} />
      </div>
      <div data-rise className="mt-2">
        <Field flow={flow} id="email" label="Email" value={flow.email} type="email" autoComplete="email" error={flow.errors.email} />
      </div>
      <div data-rise className="mt-2">
        <Field
          flow={flow}
          id="password"
          label="Password"
          value={flow.password}
          secret={!flow.showPassword}
          autoComplete="new-password"
          error={flow.errors.password}
          right={
            <button
              type="button"
              className="su-icon-btn"
              aria-label={flow.showPassword ? 'Hide password' : 'Show password'}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => flow.handle.toggleShowPassword()}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={flow.showPassword ? 'off' : 'on'}
                  className="flex"
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.1 } }}
                  transition={spring.snappy}
                >
                  {flow.showPassword ? <EyeOff size={18} strokeWidth={2.1} /> : <Eye size={18} strokeWidth={2.1} />}
                </motion.span>
              </AnimatePresence>
            </button>
          }
        />
      </div>
      <div data-rise className="mt-2">
        <UsernameField flow={flow} />
      </div>
      <div data-rise className="mt-1.5">
        <UsernameStatus flow={flow} />
      </div>
      <div data-rise className="mt-3">
        <PrimaryButton label="Continue" busy={flow.sending} target="continue-details" onClick={flow.handle.next} icon={<ArrowRight size={17} strokeWidth={2.4} />} />
      </div>
      <p data-rise className="mt-2 text-center text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
        {IS_REAL_AUTH
          ? 'We’ll email a real 8-digit OTP to verify your address.'
          : 'Demo OTP mode · Add Supabase keys in .env for real email OTP.'}
      </p>
    </Pane>
  )
}

function ProfileStep({ flow }: { flow: SignupFlow }) {
  const input = useRef<HTMLInputElement>(null)
  const p = flow.photo
  const u = flow.upload
  const uploading = u.status === 'uploading'
  const done = u.status === 'done' && p?.kind === 'upload'
  const R = 27
  const C = 2 * Math.PI * R

  return (
    <Pane id="photo">
      <div data-rise>
        <Field
          flow={flow}
          id="college"
          label="College / University"
          value={flow.college}
          autoComplete="organization"
          error={flow.errors.college}
        />
      </div>

      <div data-rise className="mt-3.5" data-part="skills-picker">
        <div className="flex items-center justify-between">
          <span className="su-label" style={{ color: flow.errors.skills ? 'var(--bad)' : undefined }}>
            {flow.errors.skills ?? 'Your skills'}
          </span>
          <span className="text-[11.5px] font-medium tabular-nums" style={{ color: 'var(--ink-3)' }}>
            {flow.skills.length} selected
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SKILLS.map((skill) => {
            const on = flow.skills.includes(skill)
            return (
              <motion.button
                key={skill}
                type="button"
                className="su-skill"
                data-on={on ? '' : undefined}
                aria-pressed={on}
                whileTap={{ scale: 0.94 }}
                onClick={() => flow.handle.toggleSkill(skill)}
              >
                {on && <Check size={11} strokeWidth={3.2} />}
                {skill}
              </motion.button>
            )
          })}
        </div>
      </div>

      <div data-rise className="mt-4">
        <div className="flex items-center justify-between">
          <span className="su-label" style={{ color: flow.errors.photo ? 'var(--bad)' : undefined }}>
            {flow.errors.photo ?? 'Profile photo or avatar'}
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-1 text-[12px] font-semibold cursor-pointer"
            style={{ color: 'var(--accent)' }}
            disabled={uploading}
            onClick={() => input.current?.click()}
          >
            <ImagePlus size={13} strokeWidth={2.2} /> {p?.kind === 'upload' ? 'Change' : 'Upload'}
          </button>
        </div>

        <div className="mt-2 flex items-center gap-2.5">
          <motion.div
            className="su-photo su-photo--sm"
            data-part="photo-circle"
            data-hover={flow.dropHover ? '' : undefined}
            data-error={flow.errors.photo ? '' : undefined}
            role="button"
            tabIndex={0}
            aria-label="Upload a profile photo"
            animate={{ scale: flow.dropHover ? 1.07 : 1 }}
            transition={spring.snappy}
            onClick={() => !uploading && input.current?.click()}
            onDragEnter={(e) => {
              e.preventDefault()
              flow.setDropHover(true)
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={() => flow.setDropHover(false)}
            onDrop={(e) => {
              e.preventDefault()
              flow.setDropHover(false)
              const f = e.dataTransfer.files?.[0]
              if (f) flow.handle.uploadPhoto(f)
            }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {p ? (
                <motion.img
                  key={p.src}
                  src={p.src}
                  alt="Your photo"
                  className="su-photo__img"
                  initial={{ scale: p.kind === 'avatar' ? 0.6 : 1, opacity: p.kind === 'avatar' ? 0 : 1 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={spring.bouncy}
                />
              ) : (
                <motion.span
                  key="empty"
                  className="flex flex-col items-center"
                  style={{ color: flow.dropHover ? 'var(--accent)' : 'var(--ink-3)' }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                >
                  {flow.dropHover ? <UploadCloud size={20} strokeWidth={1.9} /> : <Camera size={20} strokeWidth={1.9} />}
                </motion.span>
              )}
            </AnimatePresence>
            <svg className="su-photo__ring" width={60} height={60} viewBox="0 0 60 60" aria-hidden>
              <circle cx={30} cy={30} r={R} fill="none" stroke="var(--track)" strokeWidth={3} opacity={uploading || done ? 1 : 0} />
              <motion.circle
                cx={30}
                cy={30}
                r={R}
                fill="none"
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray={C}
                initial={false}
                animate={{
                  strokeDashoffset: C * (1 - (uploading || done ? u.progress : 0)),
                  stroke: done ? 'var(--good)' : 'var(--accent)',
                  opacity: uploading || done ? 1 : 0,
                }}
                transition={{ strokeDashoffset: { duration: 0.08, ease: 'linear' }, stroke: { duration: 0.3 }, opacity: { duration: 0.3, delay: done ? 1.1 : 0 } }}
                transform="rotate(-90 30 30)"
              />
            </svg>
            <span data-part="drop-ripple" className="su-photo__ripple" />
          </motion.div>

          <div className="flex flex-1 justify-between">
            {AVATARS.map((a) => {
              const on = p?.kind === 'avatar' && p.id === a.id
              return (
                <motion.button
                  key={a.id}
                  type="button"
                  className="su-avatar su-avatar--sm"
                  data-avatar={a.id}
                  aria-label={a.label}
                  aria-pressed={on}
                  data-on={on ? '' : undefined}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => flow.handle.pickAvatar(a.id)}
                >
                  <img src={a.src} alt="" />
                  <AnimatePresence>
                    {on && (
                      <motion.span
                        key="on"
                        className="su-avatar__on"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        transition={spring.bouncy}
                      >
                        <Check size={9} strokeWidth={3.6} color="#fff" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              )
            })}
          </div>

          <input
            ref={input}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) flow.handle.uploadPhoto(f)
            }}
          />
        </div>
      </div>

      <div data-rise className="mt-5">
        <PrimaryButton label="Create account" busy={flow.creating} target="create" onClick={flow.handle.next} />
      </div>
    </Pane>
  )
}

function VerifyStep({ flow }: { flow: SignupFlow }) {
  const ok = flow.codeStatus === 'ok'
  return (
    <Pane id="verify">
      <div data-rise className="flex items-center gap-3">
        <span className="su-mailicon">
          <MailCheck size={22} strokeWidth={2.1} />
        </span>
        <div className="text-[13.5px] leading-snug" style={{ color: 'var(--ink-2)' }}>
          We just emailed you an 8-digit code. It expires in 10 minutes.
        </div>
      </div>
      <div data-rise className="mt-5">
        <OtpBoxes flow={flow} />
      </div>
      <div data-rise className="mt-3 flex h-[18px] items-center justify-between text-[12.5px]">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={flow.codeStatus === 'wrong' ? 'w' : 'n'}
            style={{ color: flow.codeStatus === 'wrong' ? 'var(--bad)' : 'var(--ink-3)' }}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
          >
            {flow.codeStatus === 'wrong' ? 'That code isn’t right. Try again.' : 'Didn’t get it?'}
          </motion.span>
        </AnimatePresence>
        <button type="button" className="font-semibold tabular-nums cursor-pointer" style={{ color: flow.resendLeft ? 'var(--ink-3)' : 'var(--accent)' }} onClick={flow.resend}>
          {flow.resendLeft ? `Resend in 0:${String(flow.resendLeft).padStart(2, '0')}` : 'Resend code'}
        </button>
      </div>
      <div data-rise className="mt-6">
        <PrimaryButton label="Verify email" busy={flow.codeStatus === 'verifying'} done={ok} target="verify" onClick={flow.handle.next} />
      </div>
      <div data-rise className="mt-4 text-center text-[12.5px]" style={{ color: 'var(--ink-3)' }}>
        Wrong address?{' '}
        <button type="button" className="font-semibold cursor-pointer" style={{ color: 'var(--accent)' }} onClick={flow.changeEmail}>
          Change email
        </button>
      </div>
    </Pane>
  )
}
