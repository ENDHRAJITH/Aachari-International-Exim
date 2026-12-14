import { createClient, type User } from '@supabase/supabase-js'

export const ACCESS_COOKIE = 'admin_at'
export const REFRESH_COOKIE = 'admin_rt'

/** Non-secret value the admin UI keeps in localStorage as a "logged in" flag.
 *  The real token lives only in httpOnly cookies. */
export const SESSION_FLAG = 'cookie-session'

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? process.env.ADMIN_EMAIL ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
}

/** Only users in ADMIN_EMAILS (or with app_metadata.role === 'admin') are admins.
 *  app_metadata can only be set with the service-role key, so users can't self-assign it. */
export function isAdminUser(user: User | null | undefined): boolean {
  if (!user) return false
  if (user.app_metadata?.role === 'admin') return true
  const allowed = adminEmails()
  if (allowed.length === 0) {
    console.error('[admin] ADMIN_EMAILS is not set — nobody can log in to the admin panel. Set it in the hosting env vars.')
    return false
  }
  const email = user.email?.toLowerCase()
  return !!email && allowed.includes(email)
}

export function authClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )
}

export const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
  maxAge,
})
