import { useState } from 'react'
import { motion } from 'motion/react'
import { IS_REAL_AUTH, requestPasswordReset, verifyCode } from './service'
import { supabaseUpdatePassword } from '../lib/supabaseAuth'
import { Eye, EyeOff } from './signup-flow-icons'

const TOKEN_KEY = 'cb_supabase_token_v1'

function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

interface ForgotPasswordPanelProps {
  email: string
  onDone: (email: string) => void
  onCancel: () => void
}

/**
 * Google-style in-app Forgot Password flow:
 *  1) Verifies the 8-digit OTP sent to the user's email
 *  2) Lets them set & confirm a brand-new password directly in the app
 */
export function ForgotPasswordPanel({ email, onDone, onCancel }: ForgotPasswordPanelProps) {
  const [step, setStep] = useState<'code' | 'password'>('code')
  const [code, setCode] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState(
    IS_REAL_AUTH
      ? `We emailed an 8-digit reset code to ${email}.`
      : `Demo mode: enter 482913 to continue.`,
  )

  const handleVerifyCode = async () => {
    const clean = code.replace(/\D/g, '')
    if (IS_REAL_AUTH && clean.length < 6) {
      return setError('Enter the verification code from your email')
    }
    setError('')
    setBusy(true)
    const res = await verifyCode(clean, email)
    setBusy(false)
    if (!res.ok) {
      return setError(res.error || 'Invalid or expired code. Please try again.')
    }
    setInfo('Code verified! Now create your new password.')
    setStep('password')
  }

  const handleResend = async () => {
    setResending(true)
    setError('')
    const res = await requestPasswordReset(email)
    setResending(false)
    if (!res.ok) return setError(res.error || 'Could not resend code.')
    setInfo(`New reset code sent to ${email}. Check your inbox & spam.`)
  }

  const handleUpdatePassword = async () => {
    if (newPw.length < 8) return setError('Password must be at least 8 characters')
    if (newPw !== confirmPw) return setError('Passwords do not match')
    setError('')
    setBusy(true)

    if (IS_REAL_AUTH) {
      const token = getStoredToken()
      if (!token) {
        setBusy(false)
        return setError('Session expired. Please request a new code.')
      }
      const res = await supabaseUpdatePassword(token, newPw)
      setBusy(false)
      if (!res.ok) return setError(res.error || 'Could not update password.')
    } else {
      setBusy(false)
    }

    onDone(email)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      className="mt-5 rounded-2xl border p-4"
      style={{ background: '#f8fafc', borderColor: 'rgba(15,23,42,0.1)' }}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="su-display text-[15px] font-bold text-[#0f172a]">
          {step === 'code' ? 'Enter reset code' : 'Create new password'}
        </span>
        <button
          type="button"
          className="text-[12px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>

      <p className="text-[12.5px] leading-snug text-[#475569] mb-3">{info}</p>

      {step === 'code' ? (
        <div className="space-y-3">
          <input
            inputMode="numeric"
            maxLength={8}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
            onKeyDown={(e) => e.key === 'Enter' && void handleVerifyCode()}
            placeholder="8-digit code from email"
            className="w-full rounded-[12px] border border-slate-200 bg-white px-3.5 py-2.5 text-center text-[18px] font-bold tracking-[0.28em] text-[#0f172a] outline-none focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/15"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleVerifyCode()}
            className="su-btn su-btn--sm w-full"
          >
            {busy ? 'Verifying…' : 'Verify code'}
          </button>
          <div className="flex justify-center">
            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResend()}
              className="text-[12px] font-semibold text-[#2563EB] cursor-pointer disabled:opacity-60"
            >
              {resending ? 'Sending…' : 'Resend code'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="New password (8+ chars)"
              className="w-full rounded-[12px] border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-[14px] text-[#0f172a] outline-none focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/15"
            />
            <button
              type="button"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
              onClick={() => setShowPw((s) => !s)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <input
            type={showPw ? 'text' : 'password'}
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void handleUpdatePassword()}
            placeholder="Confirm new password"
            className="w-full rounded-[12px] border border-slate-200 bg-white px-3.5 py-2.5 text-[14px] text-[#0f172a] outline-none focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/15"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleUpdatePassword()}
            className="su-btn su-btn--sm w-full"
          >
            {busy ? 'Saving…' : 'Save new password'}
          </button>
        </div>
      )}

      {error && (
        <div className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-medium text-red-600">
          {error}
        </div>
      )}
    </motion.div>
  )
}
