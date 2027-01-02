import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Logo } from '../signup-flow-web/parts'
import { SKILLS } from '../signup-flow-web/data'
import { createAccount, IS_REAL_AUTH, logIn, sendCode, validateEmailForOtp, verifyCode } from '../signup-flow-web/service'
import { supabaseResetPassword, supabaseSignInWithGitHub, supabaseSignInWithGoogle } from '../lib/supabaseAuth'
import type { AccountResult } from '../signup-flow-web/useSignupFlow'
import pCampusMap from '../signup-flow-web/assets/project-campus-map.jpg'
import pAiStudy from '../signup-flow-web/assets/project-ai-study.jpg'
import pHackathon from '../signup-flow-web/assets/project-hackathon.jpg'

interface MobileAuthProps {
  onAccount: (account: AccountResult) => void
  onOpenDashboard: () => void
}

type Mode = 'login' | 'signup' | 'forgot'
type SignupStep = 'details' | 'verify' | 'profile'

export function MobileAuth({ onAccount, onOpenDashboard }: MobileAuthProps) {
  const [mode, setMode] = useState<Mode>('login')
  const [step, setStep] = useState<SignupStep>('details')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')

  // Shared fields
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [otp, setOtp] = useState('')
  const [college, setCollege] = useState('')
  const [username, setUsername] = useState('')
  const [skills, setSkills] = useState<string[]>(['Frontend'])

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setErr('Please enter your email and password.')
      return
    }
    setErr('')
    setBusy(true)
    const res = await logIn(email.trim(), password)
    setBusy(false)
    if (!res.account) {
      setErr(res.error || 'That email or password does not match.')
      return
    }
    onAccount({
      name: res.account.name,
      email: res.account.email,
      username: res.account.username,
      college: res.account.college,
      skills: res.account.skills,
      photo: res.account.photo,
    })
    onOpenDashboard()
  }

  const handleSendOtp = async () => {
    if (!name.trim() || !email.trim() || !password) {
      setErr('Enter your name, email, and password.')
      return
    }
    const emailCheck = validateEmailForOtp(email.trim())
    if (!emailCheck.ok) {
      setErr(emailCheck.error || 'Enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setErr('Please choose a stronger password.')
      return
    }
    setErr('')
    setBusy(true)
    const res = await sendCode(email.trim())
    setBusy(false)
    if (!res.ok) {
      setErr(res.error || 'Could not send verification code.')
      return
    }
    setInfo(res.mode === 'email' ? `We sent a verification code to ${email.trim()}.` : 'Demo code: 482913')
    setStep('verify')
  }

  const handleVerifyOtp = async () => {
    if (otp.trim().length < 6) {
      setErr('Enter the verification code sent to your email.')
      return
    }
    setErr('')
    setBusy(true)
    const res = await verifyCode(otp.trim(), email.trim(), { isSignup: true })
    setBusy(false)
    if (!res.ok) {
      setErr(res.error || 'Invalid verification code.')
      return
    }
    setInfo('')
    if (!username) {
      const base = email.split('@')[0]?.replace(/[^a-z0-9._]/gi, '').toLowerCase() || 'student'
      setUsername(base)
    }
    setStep('profile')
  }

  const handleFinishSignup = async () => {
    const cleanUser = (username.trim() || 'student').toLowerCase().replace(/[^a-z0-9._]/g, '')
    setErr('')
    setBusy(true)
    const res = await createAccount({
      name: name.trim(),
      email: email.trim(),
      password,
      username: cleanUser,
      college: college.trim() || 'Your College',
      skills: skills.length > 0 ? skills : ['Frontend'],
    })
    setBusy(false)
    if (!res.ok) {
      setErr(res.error || 'Could not create account.')
      return
    }
    onAccount({
      name: name.trim(),
      email: email.trim(),
      username: cleanUser,
      college: college.trim() || 'Your College',
      skills: skills.length > 0 ? skills : ['Frontend'],
      photo: null,
    })
    onOpenDashboard()
  }

  const handleForgot = async () => {
    if (!email.trim()) {
      setErr('Please enter your email address.')
      return
    }
    setErr('')
    setBusy(true)
    const res = await supabaseResetPassword(email.trim())
    setBusy(false)
    if (!res.ok) {
      setErr(res.error || 'Could not send reset email.')
      return
    }
    setInfo('Password reset link sent! Check your inbox.')
  }

  return (
    <div className="min-h-[100dvh] w-full overflow-y-auto px-3 py-4 flex flex-col items-center">
      <div
        className="w-full max-w-[420px] rounded-[26px] bg-white overflow-hidden"
        style={{
          boxShadow: '0 24px 60px -22px rgba(15, 23, 42, 0.22), 0 0 0 1px rgba(15, 23, 42, 0.06)',
        }}
      >
        {/* Animated gradient picture collage hero */}
        <div
          className="relative h-[196px] w-full overflow-hidden px-4 pt-3.5"
          style={{
            background: 'radial-gradient(120% 90% at 15% 15%, #3b82f6 0%, #2563eb 45%, #1e3a8a 100%)',
          }}
        >
          {/* Floating glow */}
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-35 blur-2xl"
            style={{ background: '#93c5fd' }}
          />
          <div className="relative z-10 flex items-center justify-between">
            <div className="rounded-full bg-white/95 px-2.5 py-1 shadow-sm">
              <Logo />
            </div>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur-sm">
              Student Teams
            </span>
          </div>

          {/* Animated hero: project collage on Log in, live building Profile Card on Sign up */}
          <div className="relative mt-2 h-[126px] w-full">
            <AnimatePresence mode="wait">
              {mode === 'signup' ? (
                <motion.div
                  key="live-card"
                  initial={{ opacity: 0, y: 14, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                  className="mx-auto mt-1 w-full max-w-[300px] rounded-2xl bg-white/95 p-3 shadow-2xl backdrop-blur-md"
                >
                  <div className="flex items-center gap-2.5">
                    <motion.div
                      animate={{ scale: name.trim() ? [1, 1.08, 1] : 1 }}
                      transition={{ duration: 0.25 }}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white shadow"
                      style={{ background: 'linear-gradient(135deg, #2563EB, #0f172a)' }}
                    >
                      {(name.trim().split(/\s+/).filter(Boolean).map((p) => p[0]!.toUpperCase()).slice(0, 2).join('')) || 'CB'}
                    </motion.div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-bold text-slate-900">
                        {name.trim() || 'Your Name'}
                      </div>
                      <div className="truncate text-[11px] font-medium text-blue-600">
                        @{username.trim() || (email.split('@')[0]?.replace(/[^a-z0-9._]/gi, '').toLowerCase() || 'you')}
                        {college.trim() ? ` · ${college.trim()}` : ''}
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9.5px] font-bold text-emerald-700 shrink-0">
                      {step === 'details' ? '1/3' : step === 'verify' ? '2/3' : '3/3'}
                    </span>
                  </div>

                  {/* Animated skills pills */}
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {skills.slice(0, 4).map((sk) => (
                      <motion.span
                        key={sk}
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                        className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700"
                      >
                        {sk}
                      </motion.span>
                    ))}
                  </div>

                  {/* Animated step progress bar */}
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      animate={{
                        width: step === 'details' ? '33%' : step === 'verify' ? '66%' : '100%',
                      }}
                      transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                      className="h-full rounded-full"
                      style={{ background: 'linear-gradient(90deg, #3b82f6, #2563eb)' }}
                    />
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="collage"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.22 }}
                  className="relative h-full w-full"
                >
                  <motion.div
                    animate={{ y: [0, -5, 0], rotate: -7 }}
                    transition={{ y: { duration: 4.2, repeat: Infinity, ease: 'easeInOut' } }}
                    className="absolute left-[4%] top-4 w-[108px] overflow-hidden rounded-xl bg-white p-1 shadow-xl"
                  >
                    <img src={pCampusMap} alt="" className="h-[66px] w-full rounded-lg object-cover" />
                    <div className="px-1 py-1 text-[8.5px] font-bold text-slate-800 truncate">Campus Map</div>
                  </motion.div>

                  <motion.div
                    animate={{ y: [0, -7, 0], rotate: 6 }}
                    transition={{ y: { duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 } }}
                    className="absolute right-[4%] top-2 w-[108px] overflow-hidden rounded-xl bg-white p-1 shadow-xl"
                  >
                    <img src={pHackathon} alt="" className="h-[66px] w-full rounded-lg object-cover" />
                    <div className="px-1 py-1 text-[8.5px] font-bold text-slate-800 truncate">Hackathon Hub</div>
                  </motion.div>

                  <motion.div
                    animate={{ y: [0, -6, 0], rotate: -1.5 }}
                    transition={{ y: { duration: 3.9, repeat: Infinity, ease: 'easeInOut', delay: 0.2 } }}
                    className="absolute left-1/2 top-7 w-[124px] -translate-x-1/2 overflow-hidden rounded-xl bg-white p-1 shadow-2xl"
                    style={{ zIndex: 2 }}
                  >
                    <img src={pAiStudy} alt="" className="h-[74px] w-full rounded-lg object-cover" />
                    <div className="px-1.5 py-1 text-[9px] font-bold text-slate-900 truncate">AI Study Buddy</div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Form body */}
        <div className="p-5 sm:p-6">
          {mode !== 'forgot' && (
            <div className="mb-5 grid grid-cols-2 rounded-full bg-slate-100 p-1">
              {(['login', 'signup'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className="relative h-9 rounded-full text-[13.5px] font-semibold transition cursor-pointer"
                  style={{ color: mode === m ? '#0f172a' : '#64748b' }}
                  onClick={() => {
                    setMode(m)
                    setStep('details')
                    setErr('')
                    setInfo('')
                  }}
                >
                  {mode === m && (
                    <motion.span
                      layoutId="mobile-auth-pill"
                      className="absolute inset-0 rounded-full bg-white shadow-sm"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{m === 'login' ? 'Log in' : 'Sign up'}</span>
                </button>
              ))}
            </div>
          )}

          <AnimatePresence mode="wait">
            {mode === 'login' && (
              <motion.div
                key="login"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                <h1 className="su-display text-[25px] leading-tight font-bold text-[#0f172a]">Welcome back</h1>
                <p className="mt-1 text-[13.5px] text-[#475569]">
                  Log in to find teammates and ship real projects.
                </p>

                <div className="mt-4 space-y-3">
                  <input
                    type="email"
                    className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-blue-500/15"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                  <input
                    type="password"
                    className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-blue-500/15"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    onKeyDown={(e) => e.key === 'Enter' && void handleLogin()}
                  />
                </div>

                <div className="mt-2.5 flex justify-end">
                  <button
                    type="button"
                    className="text-[13px] font-semibold text-[#2563EB] cursor-pointer"
                    onClick={() => {
                      setMode('forgot')
                      setErr('')
                      setInfo('')
                    }}
                  >
                    Forgot password?
                  </button>
                </div>

                {err && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{err}</div>}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleLogin()}
                  className="mt-4 w-full h-12 rounded-[14px] text-[15px] font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{
                    background: 'linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)',
                    boxShadow: '0 10px 22px -10px rgba(37,99,235,0.75)',
                  }}
                >
                  {busy ? 'Logging in…' : 'Log in'}
                </button>

                {IS_REAL_AUTH && (
                  <div className="mt-3 space-y-2.5">
                    <button
                      type="button"
                      onClick={supabaseSignInWithGoogle}
                      className="w-full h-11 rounded-[14px] border border-slate-200 bg-white text-[14px] font-semibold text-[#0f172a] cursor-pointer hover:bg-slate-50 flex items-center justify-center gap-2.5"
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
                      onClick={supabaseSignInWithGitHub}
                      className="w-full h-11 rounded-[14px] border border-slate-200 bg-white text-[14px] font-semibold text-[#0f172a] cursor-pointer hover:bg-slate-50 flex items-center justify-center gap-2.5"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="#0f172a" aria-hidden>
                        <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                      </svg>
                      Continue with GitHub
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {mode === 'signup' && step === 'details' && (
              <motion.div
                key="signup-details"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                <h1 className="su-display text-[24px] leading-tight font-bold text-[#0f172a]">Create account</h1>
                <p className="mt-1 text-[13.5px] text-[#475569]">Join students building real projects.</p>

                <div className="mt-4 space-y-3">
                  <input
                    className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white"
                    placeholder="Full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <input
                    type="email"
                    className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <input
                    type="password"
                    className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                {err && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{err}</div>}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSendOtp()}
                  className="mt-4 w-full h-12 rounded-[14px] text-[15px] font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{ background: 'linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)' }}
                >
                  {busy ? 'Sending code…' : 'Continue'}
                </button>
              </motion.div>
            )}

            {mode === 'signup' && step === 'verify' && (
              <motion.div
                key="signup-verify"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                <h1 className="su-display text-[24px] leading-tight font-bold text-[#0f172a]">Verify your email</h1>
                {info && <p className="mt-1 text-[13.5px] text-[#475569]">{info}</p>}

                <input
                  className="mt-5 w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-center text-[20px] tracking-[0.22em] font-bold outline-none focus:border-[#2563EB] focus:bg-white"
                  placeholder="00000000"
                  maxLength={8}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
                />

                {err && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{err}</div>}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleVerifyOtp()}
                  className="mt-4 w-full h-12 rounded-[14px] text-[15px] font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{ background: 'linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)' }}
                >
                  {busy ? 'Verifying…' : 'Verify code'}
                </button>
              </motion.div>
            )}

            {mode === 'signup' && step === 'profile' && (
              <motion.div
                key="signup-profile"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                <h1 className="su-display text-[24px] leading-tight font-bold text-[#0f172a]">Build your profile</h1>
                <p className="mt-1 text-[13.5px] text-[#475569]">Add your college and top skills.</p>

                <div className="mt-4 space-y-3">
                  <input
                    className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white"
                    placeholder="Username (e.g., rudra.dev)"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                  <input
                    className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white"
                    placeholder="College / University"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-2 pt-1">
                    {SKILLS.map((skill) => {
                      const active = skills.includes(skill)
                      return (
                        <button
                          key={skill}
                          type="button"
                          className="rounded-full px-3 py-1.5 text-[12.5px] font-semibold border cursor-pointer"
                          style={{
                            background: active ? '#2563EB' : '#f8fafc',
                            color: active ? '#ffffff' : '#475569',
                            borderColor: active ? '#2563EB' : '#e2e8f0',
                          }}
                          onClick={() =>
                            setSkills((prev) => (active ? prev.filter((x) => x !== skill) : [...prev, skill]))
                          }
                        >
                          {skill}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {err && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{err}</div>}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleFinishSignup()}
                  className="mt-5 w-full h-12 rounded-[14px] text-[15px] font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{ background: 'linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)' }}
                >
                  {busy ? 'Creating…' : 'Create account'}
                </button>
              </motion.div>
            )}

            {mode === 'forgot' && (
              <motion.div
                key="forgot"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                <h1 className="su-display text-[24px] leading-tight font-bold text-[#0f172a]">Reset password</h1>
                <p className="mt-1 text-[13.5px] text-[#475569]">We’ll email you a link to reset your password.</p>
                <input
                  type="email"
                  className="mt-4 w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white"
                  placeholder="Your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {err && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{err}</div>}
                {info && <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-700">{info}</div>}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleForgot()}
                  className="mt-4 w-full h-12 rounded-[14px] text-[15px] font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{ background: 'linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)' }}
                >
                  {busy ? 'Sending…' : 'Send reset link'}
                </button>
                <button
                  type="button"
                  className="mt-3 w-full text-[13.5px] font-semibold text-slate-600 cursor-pointer"
                  onClick={() => {
                    setMode('login')
                    setErr('')
                    setInfo('')
                  }}
                >
                  Back to Log in
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
