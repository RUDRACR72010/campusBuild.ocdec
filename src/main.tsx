import { lazy, StrictMode, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, motion } from 'motion/react'
import './index.css'
import { SignupFlowWeb } from './signup-flow-web'
import { PAGE_H, PAGE_W } from './signup-flow-web/layout'
import type { AccountResult } from './signup-flow-web/useSignupFlow'
import { logOut } from './signup-flow-web/service'
import {
  clearToken,
  isSupabaseConfigured,
  loadToken,
  saveSessionTokens,
  supabaseFetchUser,
  supabaseGetSessionUser,
  supabaseRefreshSession,
  supabaseUpdatePassword,
} from './lib/supabaseAuth'
import { Logo } from './signup-flow-web/parts'
import { MobileAuth } from './components/MobileAuth'
import { LandingPage } from './components/LandingPage'
import type { DashboardTab } from './dashboard/data'

const Dashboard = lazy(() => import('./dashboard/Dashboard').then((m) => ({ default: m.Dashboard })))

const SESSION_KEY = 'cb_session_v1'

function loadSession(): AccountResult | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as AccountResult) : null
  } catch {
    return null
  }
}

function saveSession(account: AccountResult | null) {
  try {
    if (account) localStorage.setItem(SESSION_KEY, JSON.stringify(account))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore storage errors */
  }
}

function readRecoveryToken(): string | null {
  try {
    const hash = window.location.hash.replace(/^#/, '')
    if (!hash) return null
    const params = new URLSearchParams(hash)
    if (params.get('type') === 'recovery' && params.get('access_token')) {
      return params.get('access_token')
    }
    return null
  } catch {
    return null
  }
}

function ResetPasswordScreen({ token, onDone }: { token: string; onDone: () => void }) {
  const [pw, setPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  const submit = async () => {
    if (pw.length < 8) return setErr('Password must be at least 8 characters')
    if (pw !== confirmPw) return setErr('Passwords do not match')
    setErr('')
    setBusy(true)
    const res = await supabaseUpdatePassword(token, pw)
    setBusy(false)
    if (!res.ok) return setErr(res.error || 'Could not update password. Try a new reset link.')
    setDone(true)
    window.history.replaceState(null, '', window.location.pathname)
    window.setTimeout(() => onDone(), 1200)
  }

  return (
    <div className="cb-viewport px-4">
      <div
        className="w-full max-w-[420px] rounded-[26px] bg-white p-8"
        style={{
          boxShadow: '0 30px 70px -25px rgba(15, 23, 42, 0.22), 0 0 0 1px rgba(15, 23, 42, 0.06)',
        }}
      >
        <div className="mb-6">
          <Logo />
        </div>
        <h1 className="su-display text-[26px] font-bold tracking-[-0.025em] text-[#0f172a]">
          Set a new password
        </h1>
        <p className="mt-1.5 text-[14px] text-[#475569]">
          Choose a strong password for your account.
        </p>

        <div className="mt-5 space-y-3">
          <input
            type="password"
            className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3.5 text-[14.5px] outline-none focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-blue-500/15"
            placeholder="New password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          <input
            type="password"
            className="w-full rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3.5 text-[14.5px] outline-none focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-blue-500/15"
            placeholder="Confirm new password"
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void submit()}
          />
        </div>

        {err && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-600">
            {err}
          </div>
        )}
        {done && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-700">
            Password updated! Taking you back to Log in…
          </div>
        )}

        <button
          type="button"
          disabled={busy || done}
          onClick={() => void submit()}
          className="mt-5 w-full rounded-[16px] py-3.5 text-[15px] font-semibold text-white cursor-pointer disabled:opacity-60"
          style={{
            background: 'linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)',
            boxShadow: '0 10px 22px -10px rgba(37,99,235,0.75)',
          }}
        >
          {done ? 'Updated ✓' : busy ? 'Updating…' : 'Update password'}
        </button>
      </div>
    </div>
  )
}

function App() {
  const [scale, setScale] = useState(1)
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false))
  const [recoveryToken, setRecoveryToken] = useState<string | null>(() => readRecoveryToken())
  const [account, setAccount] = useState<AccountResult | null>(() => loadSession())
  const [inDashboard, setInDashboard] = useState<boolean>(() => !!loadSession())
  const [showAuth, setShowAuth] = useState<boolean>(false)
  const [initialTab, setInitialTab] = useState<DashboardTab>('home')

  // Handle Google OAuth redirect (#access_token=...)
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '')
    if (!hash) return
    const params = new URLSearchParams(hash)
    const token = params.get('access_token')
    const refreshToken = params.get('refresh_token') ?? undefined
    const type = params.get('type')
    if (!token || type === 'recovery') return

    saveSessionTokens(token, refreshToken)
    void supabaseFetchUser(token).then((user) => {
      if (!user) return
      const meta = (user.user_metadata ?? {}) as Record<string, unknown>
      const email = user.email ?? ''
      const name = (meta.full_name as string) || (meta.name as string) || email.split('@')[0] || 'Student'
      const username = (meta.username as string) || (email.split('@')[0]?.replace(/[^a-z0-9._]/gi, '').toLowerCase() ?? 'student')
      const photo = (meta.avatar_url as string) || (meta.picture as string) || null
      const acc: AccountResult = {
        name,
        email,
        username,
        college: (meta.college as string) || 'Your College',
        skills: (meta.skills as string[]) || ['Frontend'],
        photo,
      }
      saveSession(acc)
      setAccount(acc)
      setInitialTab('home')
      setInDashboard(true)
      window.history.replaceState(null, '', window.location.pathname)
    })
  }, [])

  // Keep local session in sync with live Supabase Auth session on page refresh
  useEffect(() => {
    if (!isSupabaseConfigured()) return
    const hash = window.location.hash.replace(/^#/, '')
    if (hash && new URLSearchParams(hash).get('access_token')) return

    const token = loadToken()
    if (!token) return

    let cancelled = false
    void supabaseGetSessionUser(token).then(({ user, unauthorized }) => {
      if (cancelled) return
      if (unauthorized) {
        clearToken()
        saveSession(null)
        setAccount(null)
        setInDashboard(false)
        return
      }
      if (!user) return

      const meta = (user.user_metadata ?? {}) as Record<string, unknown>
      const email = user.email ?? ''
      setAccount((prev) => {
        const synced: AccountResult = {
          name: (meta.full_name as string) || (meta.name as string) || prev?.name || email.split('@')[0] || 'Student',
          email: email || prev?.email || '',
          username:
            (meta.username as string) ||
            prev?.username ||
            (email.split('@')[0]?.replace(/[^a-z0-9._]/gi, '').toLowerCase() ?? 'student'),
          college: (meta.college as string) || prev?.college || 'Your College',
          skills: (Array.isArray(meta.skills) ? (meta.skills as string[]) : null) || prev?.skills || ['Frontend'],
          photo: (meta.avatar_url as string) || (meta.picture as string) || prev?.photo || null,
        }
        saveSession(synced)
        return synced
      })
      setInDashboard(true)
    })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const update = () => {
      setIsMobile(window.innerWidth < 768)
      const padX = 24
      const padY = 20
      const sx = (window.innerWidth - padX) / PAGE_W
      const sy = (window.innerHeight - padY) / PAGE_H
      setScale(Math.min(1, Math.max(0.45, Math.min(sx, sy))))
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  const handleUpdateUser = (next: AccountResult) => {
    setAccount(next)
    saveSession(next)
  }

  // Keep session alive automatically while the tab stays open (~45m refresh cadence)
  useEffect(() => {
    if (!isSupabaseConfigured() || !inDashboard) return
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void supabaseRefreshSession().then(({ unauthorized }) => {
        if (unauthorized) {
          clearToken()
          saveSession(null)
          setAccount(null)
          setInDashboard(false)
        }
      })
    }, 45 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [inDashboard])

  const handleLogout = () => {
    void logOut()
    saveSession(null)
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k && k.startsWith('cb_') && k !== 'cb_local_accounts_v1') {
          keysToRemove.push(k)
        }
      }
      for (const k of keysToRemove) localStorage.removeItem(k)
    } catch {
      /* ignore */
    }
    setInDashboard(false)
    setAccount(null)
  }

  if (recoveryToken) {
    return <ResetPasswordScreen token={recoveryToken} onDone={() => setRecoveryToken(null)} />
  }

  return (
    <AnimatePresence mode="wait">
      {inDashboard && account ? (
        <motion.div
          key="dashboard"
          initial={{ opacity: 0, scale: 0.99 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          style={{ width: '100vw', height: '100vh' }}
        >
          <Suspense
            fallback={
              <div className="grid h-screen w-screen place-items-center bg-[#f1f5f9] text-sm font-medium text-slate-500">
                Loading CampusBuild…
              </div>
            }
          >
            <Dashboard
              user={account}
              initialTab={initialTab}
              onUpdateUser={handleUpdateUser}
              onLogout={handleLogout}
            />
          </Suspense>
        </motion.div>
      ) : !showAuth ? (
        <motion.div
          key="landing"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          style={{ width: '100vw', height: '100dvh', overflowY: 'auto' }}
        >
          <LandingPage
            onGetStarted={() => setShowAuth(true)}
            onSignIn={() => setShowAuth(true)}
          />
        </motion.div>
      ) : isMobile ? (
        <motion.div
          key="mobile-auth"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          style={{ width: '100vw', height: '100dvh', overflowY: 'auto' }}
        >
          <MobileAuth
            onAccount={(acc) => {
              setAccount(acc)
              saveSession(acc)
            }}
            onOpenDashboard={() => {
              setInitialTab('discover')
              setInDashboard(true)
            }}
          />
        </motion.div>
      ) : (
        <motion.div
          key="auth"
          className="cb-viewport"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.22 }}
        >
          <div
            className="cb-stage"
            style={{
              width: PAGE_W * scale,
              height: PAGE_H * scale,
            }}
          >
            <div
              style={{
                width: PAGE_W,
                height: PAGE_H,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
              }}
            >
              <SignupFlowWeb
                accent="#2563EB"
                onAccount={(acc) => {
                  setAccount(acc)
                  saveSession(acc)
                }}
                onOpenDashboard={(tab) => {
                  setInitialTab(tab)
                  setInDashboard(true)
                }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
