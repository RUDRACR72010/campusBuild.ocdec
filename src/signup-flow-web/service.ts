/**
 * Auth API for CampusBuild:
 *  - When VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY are set in `.env`:
 *      Uses REAL Supabase Email OTP + REAL bcrypt-hashed password authentication.
 *  - Before `.env` is configured:
 *      Falls back cleanly to local mode (using Web Crypto SHA-256 hashing for newly created accounts
 *      and OTP code 482913 shown in the on-screen toast so you can keep testing the UI).
 */
import {
  isSupabaseConfigured,
  supabaseCompleteSignup,
  supabaseSendOtp,
  supabaseSignInWithPassword,
  supabaseSignOut,
  supabaseVerifyOtp,
} from '../lib/supabaseAuth'

export const IS_REAL_AUTH = isSupabaseConfigured()
export const CODE = '482913'
export const CHECK_MS = 420
export const SEND_MS = 650
export const VERIFY_MS = 560
export const LOGIN_MS = 720
export const CREATE_MS = 700
export const UPLOAD_MS = 1350

const LOCAL_ACCOUNTS_KEY = 'cb_local_accounts_v1'

export interface StoredAccount {
  name: string
  email: string
  passwordHash?: string
  username: string
  college: string
  skills: string[]
  photo: string | null
}

const TAKEN = new Set(['admin', 'campusbuild', 'support', 'team', 'root', 'help'])

/** Hashes a password using browser Web Crypto SHA-256 (used only in local fallback mode). */
async function hashPassword(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`campusbuild:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function loadLocalAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY)
    return raw ? (JSON.parse(raw) as StoredAccount[]) : []
  } catch {
    return []
  }
}

function saveLocalAccounts(accounts: StoredAccount[]) {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts))
  } catch {
    /* ignore */
  }
}

// Pre-seeded fallback demo hashes (computed lazily during login check)
const DEMO_SEEDS: { name: string; email: string; username: string; college: string; skills: string[]; hash: string }[] = [
  {
    name: 'Rudra Pratap',
    email: 'rp010042@gmail.com',
    username: 'rudra.dev',
    college: 'Your College',
    skills: ['Frontend', 'Full Stack'],
    hash: '',
  },
  {
    name: 'Ira Kapoor',
    email: 'ira@iitd.ac.in',
    username: 'ira.kapoor',
    college: 'IIT Delhi',
    skills: ['Frontend', 'UI/UX'],
    hash: '',
  },
]

const wait = <T,>(ms: number, value: T) => new Promise<T>((resolve) => window.setTimeout(() => resolve(value), ms))

export const USERNAME_RULE = /^[a-z0-9](?:[a-z0-9._]{1,18}[a-z0-9])?$/

export function checkUsername(username: string): Promise<'available' | 'taken'> {
  return wait(CHECK_MS, TAKEN.has(username.toLowerCase()) ? 'taken' : 'available')
}

/** Free username suggestions built from the student's name. */
export function suggestUsernames(name: string, wanted: string): string[] {
  const parts = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
  const first = parts[0] ?? wanted
  const last = parts[parts.length - 1] ?? ''
  const ideas = [
    last && first !== last ? `${first}.${last}` : `${first}.dev`,
    `${first}.builds`,
    last ? `${first}${last}.codes` : `${first}.codes`,
  ]
  return [...new Set(ideas)].filter((u) => !TAKEN.has(u) && USERNAME_RULE.test(u)).slice(0, 3)
}

const COMMON_EMAIL_TYPOS: Record<string, string> = {
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gamail.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.in': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'hotmal.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'iclod.com': 'icloud.com',
}

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'test.com',
  'fake.com',
  'invalid.com',
  'mailinator.com',
  'tempmail.com',
])

export function validateEmailForOtp(rawEmail: string): { ok: boolean; error?: string } {
  const email = rawEmail.trim().toLowerCase()
  if (!email) return { ok: false, error: 'Enter your email address' }
  if (!EMAIL_RULE.test(email) || email.includes('..')) {
    return { ok: false, error: 'Enter a valid email address (e.g., name@gmail.com)' }
  }
  const [local = '', domain = ''] = email.split('@')
  if (!local || local.startsWith('.') || local.endsWith('.') || !domain || domain.startsWith('.') || domain.endsWith('.')) {
    return { ok: false, error: 'Enter a valid email address (e.g., name@gmail.com)' }
  }
  const suggestion = COMMON_EMAIL_TYPOS[domain]
  if (suggestion) {
    return { ok: false, error: `Invalid email domain "${domain}". Did you mean "${suggestion}"?` }
  }
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) {
    return { ok: false, error: `Please use a real email address, not "${domain}".` }
  }
  return { ok: true }
}

export async function sendCode(email: string): Promise<{ ok: boolean; mode: 'email' | 'demo'; error?: string }> {
  const cleanEmail = email.trim().toLowerCase()
  const check = validateEmailForOtp(cleanEmail)
  if (!check.ok) {
    return { ok: false, mode: IS_REAL_AUTH ? 'email' : 'demo', error: check.error || 'Enter a valid email address' }
  }
  if (IS_REAL_AUTH) {
    const res = await supabaseSendOtp(cleanEmail)
    return { ...res, mode: 'email' }
  }
  await wait(SEND_MS, undefined)
  return { ok: true, mode: 'demo' }
}

export async function verifyCode(
  code: string,
  email: string,
  options?: { isSignup?: boolean },
): Promise<{ ok: boolean; error?: string }> {
  if (IS_REAL_AUTH) {
    return supabaseVerifyOtp(email, code, options)
  }
  const ok = await wait(VERIFY_MS, code === CODE)
  return { ok, error: ok ? undefined : 'That code isn’t right. Try again.' }
}

export async function logIn(email: string, password: string): Promise<{ account: StoredAccount | null; error?: string }> {
  const cleanEmail = email.trim().toLowerCase()

  if (IS_REAL_AUTH) {
    const { user, error } = await supabaseSignInWithPassword(cleanEmail, password)
    if (!user) return { account: null, error: error ?? 'Invalid email or password' }
    const meta = user.user_metadata ?? {}
    return {
      account: {
        name: meta.name || cleanEmail.split('@')[0] || 'Student',
        email: user.email || cleanEmail,
        username: meta.username || (cleanEmail.split('@')[0] ?? 'student'),
        college: meta.college || 'Your College',
        skills: meta.skills ?? [],
        photo: null,
      },
    }
  }

  // Local fallback mode with SHA-256 verification
  const inputHash = await hashPassword(password)
  const localMatch = loadLocalAccounts().find(
    (a) => a.email.toLowerCase() === cleanEmail && a.passwordHash === inputHash,
  )
  if (localMatch) {
    return { account: await wait(LOGIN_MS, localMatch) }
  }

  // Also support pre-existing local demo accounts
  const rudraHash = await hashPassword('rudra@900513')
  const iraHash = await hashPassword('Campus2026!')
  const demoMap: Record<string, string> = {
    'rp010042@gmail.com': rudraHash,
    'ira@iitd.ac.in': iraHash,
  }
  const seed = DEMO_SEEDS.find((s) => s.email === cleanEmail && demoMap[s.email] === inputHash)
  if (seed) {
    return {
      account: await wait(LOGIN_MS, {
        name: seed.name,
        email: seed.email,
        username: seed.username,
        college: seed.college,
        skills: seed.skills,
        photo: null,
      }),
    }
  }

  await wait(LOGIN_MS, undefined)
  return { account: null, error: 'That email or password doesn’t match' }
}

/** Upload the cropped avatar with smooth progress updates. */
export function uploadAvatar(_image: string, onProgress: (p: number) => void): Promise<{ url: string }> {
  return new Promise((resolve) => {
    const t0 = performance.now()
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / UPLOAD_MS)
      onProgress(1 - Math.pow(1 - t, 2.2))
      if (t < 1) requestAnimationFrame(step)
      else resolve({ url: 'https://cdn.campusbuild.in/avatars/student.jpg' })
    }
    onProgress(0)
    requestAnimationFrame(step)
  })
}

export async function createAccount(details: {
  name: string
  email: string
  password: string
  username: string
  college: string
  skills: string[]
}): Promise<{ ok: boolean; error?: string }> {
  TAKEN.add(details.username.toLowerCase())

  if (IS_REAL_AUTH) {
    return supabaseCompleteSignup({
      password: details.password,
      name: details.name,
      username: details.username,
      college: details.college,
      skills: details.skills,
    })
  }

  // Save hashed password locally for fallback mode (never plaintext!)
  const passwordHash = await hashPassword(details.password)
  const existing = loadLocalAccounts().filter((a) => a.email.toLowerCase() !== details.email.toLowerCase())
  saveLocalAccounts([
    ...existing,
    {
      name: details.name,
      email: details.email.trim().toLowerCase(),
      passwordHash,
      username: details.username,
      college: details.college,
      skills: details.skills,
      photo: null,
    },
  ])
  await wait(CREATE_MS, undefined)
  return { ok: true }
}

export async function requestPasswordReset(email: string): Promise<{ ok: boolean; mode: 'email' | 'demo'; error?: string }> {
  const cleanEmail = email.trim().toLowerCase()
  const check = validateEmailForOtp(cleanEmail)
  if (!check.ok) {
    return { ok: false, mode: IS_REAL_AUTH ? 'email' : 'demo', error: check.error || 'Enter a valid email address' }
  }
  if (IS_REAL_AUTH) {
    // Sends the 8-digit OTP email (uses your Magic link or OTP template) so users reset right inside the app!
    const res = await supabaseSendOtp(cleanEmail)
    return { ...res, mode: 'email' }
  }
  await wait(SEND_MS, undefined)
  return { ok: true, mode: 'demo' }
}

export async function logOut(): Promise<void> {
  await supabaseSignOut()
}

export const EMAIL_RULE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
