import { useState } from 'react'
import { Logo } from '../signup-flow-web/parts'
import { SKILLS } from '../signup-flow-web/data'
import { createAccount, IS_REAL_AUTH, logIn, sendCode, verifyCode } from '../signup-flow-web/service'
import { supabaseResetPassword, supabaseSignInWithGoogle } from '../lib/supabaseAuth'
import type { AccountResult } from '../signup-flow-web/useSignupFlow'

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
    if (!name.trim() || !email.trim() || password.length < 8) {
      setErr('Enter your name, email, and a password (8+ chars).')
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
    setInfo(res.mode === 'email' ? `We sent a 6-digit code to ${email.trim()}.` : 'Demo code: 482913')
    setStep('verify')
  }

  const handleVerifyOtp = async () => {
    if (otp.trim().length < 6) {
      setErr('Enter the 6-digit verification code.')
      return
    }
    setErr('')
    setBusy(true)
    const res = await verifyCode(email.trim(), otp.trim())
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
    <div className="min-h-[100dvh] w-full overflow-y-auto px-4 py-8 flex items-center justify-center">
      <div
        className="w-full max-w-[400px] rounded-[26px] bg-white p-6"
        style={{
          boxShadow: '0 24px 60px -22px rgba(15, 23, 42, 0.2), 0 0 0 1px rgba(15, 23, 42, 0.06)',
        }}
      >
        <div className="mb-6 flex items-center justify-between">
          <Logo />
        </div>

        {mode !== 'forgot' && (
          <div className="mb-5 grid grid-cols-2 rounded-full bg-slate-100 p-1">
            {(['login', 'signup'] as const).map((m) => (
              <button
                key={m}
                type="button"
                className="h-9 rounded-full text-[13.5px] font-semibold transition cursor-pointer"
                style={{
                  background: mode === m ? '#ffffff' : 'transparent',
                  color: mode === m ? '#0f172a' : '#64748b',
                  boxShadow: mode === m ? '0 2px 6px rgba(15,23,42,0.08)' : 'none',
                }}
                onClick={() => {
                  setMode(m)
                  setStep('details')
                  setErr('')
                  setInfo('')
                }}
              >
                {m === 'login' ? 'Log in' : 'Sign up'}
              </button>
            ))}
          </div>
        )}

        {mode === 'login' && (
          <div>
            <h1 className="su-display text-[26px] leading-tight font-bold text-[#0f172a]">Welcome back</h1>
            <p className="mt-1.5 text-[14px] text-[#475569]">
              Log in to find teammates and ship real projects.
            </p>

            <div className="mt-5 space-y-3">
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
              <button
                type="button"
                onClick={supabaseSignInWithGoogle}
                className="mt-3 w-full h-11 rounded-[14px] border border-slate-200 bg-white text-[14px] font-semibold text-[#0f172a] cursor-pointer hover:bg-slate-50"
              >
                Continue with Google
              </button>
            )}
          </div>
        )}

        {mode === 'signup' && step === 'details' && (
          <div>
            <h1 className="su-display text-[25px] leading-tight font-bold text-[#0f172a]">Create account</h1>
            <p className="mt-1.5 text-[14px] text-[#475569]">Join students building real projects.</p>

            <div className="mt-5 space-y-3">
              <input
                className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white"
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <input
                type="email"
                className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white"
                placeholder="College or personal email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <input
                type="password"
                className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white"
                placeholder="Password (8+ characters)"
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
          </div>
        )}

        {mode === 'signup' && step === 'verify' && (
          <div>
            <h1 className="su-display text-[25px] leading-tight font-bold text-[#0f172a]">Verify your email</h1>
            {info && <p className="mt-1.5 text-[14px] text-[#475569]">{info}</p>}

            <input
              className="mt-5 w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-center text-[20px] tracking-[0.25em] font-bold outline-none focus:border-[#2563EB] focus:bg-white"
              placeholder="000000"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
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
          </div>
        )}

        {mode === 'signup' && step === 'profile' && (
          <div>
            <h1 className="su-display text-[25px] leading-tight font-bold text-[#0f172a]">Build your profile</h1>
            <p className="mt-1.5 text-[14px] text-[#475569]">Add your college and top skills.</p>

            <div className="mt-5 space-y-3">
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
          </div>
        )}

        {mode === 'forgot' && (
          <div>
            <h1 className="su-display text-[25px] leading-tight font-bold text-[#0f172a]">Reset password</h1>
            <p className="mt-1.5 text-[14px] text-[#475569]">We’ll email you a link to reset your password.</p>
            <input
              type="email"
              className="mt-5 w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-[#2563EB] focus:bg-white"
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
          </div>
        )}
      </div>
    </div>
  )
}
