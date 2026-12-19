'use client'
import { createBrowserClient } from '@supabase/ssr'
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/env'

let client: ReturnType<typeof createBrowserClient> | undefined

/** Browser Supabase client (anon key + the user's session cookie; RLS applies). */
export function createClient() {
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  return client
}
