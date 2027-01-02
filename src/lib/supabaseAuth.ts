/**
 * Lightweight Supabase Auth REST client — zero extra npm packages required.
 * Uses official Supabase Auth v1 endpoints for:
 *  - Real Email OTP (send + verify)
 *  - Real hashed password storage & sign-in
 *  - Session sign-out
 */

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? ''
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''
const TOKEN_KEY = 'cb_supabase_token_v1'
const REFRESH_TOKEN_KEY = 'cb_supabase_refresh_token_v1'

export const isSupabaseConfigured = () =>
  Boolean(
    SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes('YOUR_PROJECT_REF') &&
    !SUPABASE_ANON_KEY.includes('PASTE_YOUR') &&
    !SUPABASE_ANON_KEY.startsWith('sb_secret_'),
  )

interface SupabaseAuthError {
  msg?: string
  message?: string
  error_description?: string
}

interface SupabaseUser {
  id: string
  email?: string
  created_at?: string
  user_metadata?: {
    name?: string
    username?: string
    college?: string
    skills?: string[]
  }
}

interface SupabaseSessionResponse {
  access_token?: string
  refresh_token?: string
  user?: SupabaseUser
}

function getHeaders(accessToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
  }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  return headers
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as SupabaseAuthError
    return data.msg || data.message || data.error_description || `Request failed (${res.status})`
  } catch {
    return `Request failed (${res.status})`
  }
}

function saveToken(token?: string, refreshToken?: string) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
    else if (!token) localStorage.removeItem(REFRESH_TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

export function saveSessionTokens(accessToken?: string, refreshToken?: string): void {
  saveToken(accessToken, refreshToken)
}

export function loadRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY)
  } catch {
    return null
  }
}

export function loadToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function clearToken(): void {
  saveToken(undefined)
}

/** Sends a real 6-digit OTP email via Supabase Auth. */
export async function supabaseSendOtp(email: string): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      create_user: true,
    }),
  })
  if (!res.ok) return { ok: false, error: await parseError(res) }
  return { ok: true }
}

/** Verifies the email OTP code via Supabase Auth. Blocks password overwrite if email already exists during signup. */
export async function supabaseVerifyOtp(
  email: string,
  token: string,
  options?: { isSignup?: boolean },
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      type: 'email',
      email: email.trim().toLowerCase(),
      token: token.trim(),
    }),
  })
  if (!res.ok) return { ok: false, error: await parseError(res) }
  const data = (await res.json()) as SupabaseSessionResponse

  // Guard: during Sign Up, refuse to overwrite an already-registered account's password
  if (options?.isSignup && data.user) {
    const createdMs = data.user.created_at ? Date.parse(data.user.created_at) : NaN
    const isOldAccount = Number.isFinite(createdMs) && Date.now() - createdMs > 5 * 60 * 1000
    const hasExistingProfile = Boolean(data.user.user_metadata?.username)
    if (isOldAccount || hasExistingProfile) {
      saveToken(undefined)
      return {
        ok: false,
        error: 'This email is already registered. Please use Log in (or Forgot password).',
      }
    }
  }

  if (data.access_token) saveToken(data.access_token, data.refresh_token)
  return { ok: true }
}

/** Sets the user's real password (hashed securely by Supabase Auth) and saves profile metadata. */
export async function supabaseCompleteSignup(details: {
  password: string
  name: string
  username: string
  college: string
  skills: string[]
}): Promise<{ ok: boolean; error?: string }> {
  const token = loadToken()
  if (!token) return { ok: false, error: 'Verification session expired. Please verify your email again.' }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: 'PUT',
    headers: getHeaders(token),
    body: JSON.stringify({
      password: details.password,
      data: {
        name: details.name,
        username: details.username,
        college: details.college,
        skills: details.skills,
      },
    }),
  })
  if (!res.ok) return { ok: false, error: await parseError(res) }
  return { ok: true }
}

/** Logs in with real email + password verification on Supabase Auth. */
export async function supabaseSignInWithPassword(
  email: string,
  password: string,
): Promise<{ user: SupabaseUser | null; error?: string }> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
    }),
  })
  if (!res.ok) return { user: null, error: await parseError(res) }
  const data = (await res.json()) as SupabaseSessionResponse
  if (data.access_token) saveToken(data.access_token, data.refresh_token)
  return { user: data.user ?? null }
}

/** Sends a password reset email via Supabase Auth. */
export async function supabaseResetPassword(email: string): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/recover`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
    }),
  })
  if (!res.ok) return { ok: false, error: await parseError(res) }
  return { ok: true }
}

/** Updates the password using a recovery access_token from the email reset link. */
export async function supabaseUpdatePassword(
  accessToken: string,
  newPassword: string,
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: 'PUT',
    headers: getHeaders(accessToken),
    body: JSON.stringify({ password: newPassword }),
  })
  if (!res.ok) return { ok: false, error: await parseError(res) }
  return { ok: true }
}

/** Fetches the authenticated user's profile from Supabase Auth using an access_token. */
export async function supabaseFetchUser(accessToken: string): Promise<SupabaseUser | null> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: 'GET',
    headers: getHeaders(accessToken),
  })
  if (!res.ok) return null
  return (await res.json()) as SupabaseUser
}

/** Refreshes the Supabase Auth session using the stored refresh_token. */
export async function supabaseRefreshSession(): Promise<{ user: SupabaseUser | null; unauthorized: boolean }> {
  const refreshToken = loadRefreshToken()
  if (!refreshToken || !isSupabaseConfigured()) return { user: null, unauthorized: true }
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      return { user: null, unauthorized: true }
    }
    if (!res.ok) return { user: null, unauthorized: false }
    const data = (await res.json()) as SupabaseSessionResponse
    if (data.access_token) {
      saveToken(data.access_token, data.refresh_token)
      return { user: data.user ?? null, unauthorized: false }
    }
    return { user: null, unauthorized: true }
  } catch {
    return { user: null, unauthorized: false }
  }
}

/** Validates the stored access token with Supabase Auth and auto-refreshes if expired. */
export async function supabaseGetSessionUser(
  accessToken: string,
): Promise<{ user: SupabaseUser | null; unauthorized: boolean }> {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: 'GET',
      headers: getHeaders(accessToken),
    })
    if (res.status === 401 || res.status === 403) {
      // Access token expired (~1h) — silently refresh using refresh_token so user stays logged in!
      return await supabaseRefreshSession()
    }
    if (!res.ok) return { user: null, unauthorized: false }
    return { user: (await res.json()) as SupabaseUser, unauthorized: false }
  } catch {
    return { user: null, unauthorized: false }
  }
}

/** Starts real Google OAuth sign-in via Supabase Auth. */
export function supabaseSignInWithGoogle(): void {
  const redirectTo = encodeURIComponent(window.location.origin)
  window.location.href = `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${redirectTo}`
}

/** Starts real GitHub OAuth sign-in via Supabase Auth. */
export function supabaseSignInWithGitHub(): void {
  const redirectTo = encodeURIComponent(window.location.origin)
  window.location.href = `${SUPABASE_URL}/auth/v1/authorize?provider=github&redirect_to=${redirectTo}`
}

/** Permanently deletes the currently authenticated user's own account via Supabase RPC. */
export async function supabaseDeleteOwnAccount(): Promise<{ ok: boolean; error?: string }> {
  const token = loadToken()
  if (!isSupabaseConfigured() || !token) return { ok: false, error: 'Please sign in first.' }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_own_account`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({}),
    })
    if (!res.ok) return { ok: false, error: await parseError(res) }
    saveToken(undefined)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

/** Signs out the current Supabase Auth session. */
export async function supabaseSignOut(): Promise<void> {
  const token = loadToken()
  saveToken(undefined)
  if (!isSupabaseConfigured() || !token) return
  try {
    await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: getHeaders(token),
    })
  } catch {
    /* ignore network error on logout */
  }
}
