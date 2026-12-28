/**
 * Shared Supabase JS client for real-time database queries, presence, and live messaging.
 * Reuses the existing access token stored by supabaseAuth.ts.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { isSupabaseConfigured, loadToken } from './supabaseAuth'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? ''
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''

let client: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers)
          const token = loadToken()
          if (token) {
            headers.set('Authorization', `Bearer ${token}`)
          }
          return fetch(input, { ...init, headers })
        },
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  }

  const token = loadToken()
  if (token) {
    void client.realtime.setAuth(token)
  }
  return client
}
