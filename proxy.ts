import { NextRequest, NextResponse } from 'next/server'
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  authClient,
  cookieOptions,
  isAdminUser,
} from '@/lib/adminAuth'

const ALLOWED_ORIGINS = new Set([
  'http://localhost:3000',
  'https://aachariexim.com',
  'https://www.aachariexim.com',
])

const PUBLIC_ADMIN_API = new Set(['/api/admin/login', '/api/admin/logout'])

function isAllowedOrigin(origin: string, request: NextRequest) {
  // Exact match only (startsWith let "https://aachariexim.com.evil.com" through).
  // The app's own origin is allowed too, so Vercel preview deployments work.
  return ALLOWED_ORIGINS.has(origin) || origin === request.nextUrl.origin
}

function json(status: number, error: string) {
  return NextResponse.json({ success: false, error }, { status })
}

type Session = { ok: true; refreshed?: { access: string; refresh: string; expiresIn: number } } | { ok: false }

/** Validates the admin session from the httpOnly cookie (or a Bearer header for
 *  scripts), refreshing an expired access token with the refresh cookie. */
async function checkAdmin(request: NextRequest): Promise<Session> {
  const supabase = authClient()
  const header = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  const access = request.cookies.get(ACCESS_COOKIE)?.value || (header && header.split('.').length === 3 ? header : undefined)

  if (access) {
    const { data, error } = await supabase.auth.getUser(access)
    if (!error && data.user) return isAdminUser(data.user) ? { ok: true } : { ok: false }
  }

  const refresh = request.cookies.get(REFRESH_COOKIE)?.value
  if (!refresh) return { ok: false }

  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refresh })
  if (error || !data.session || !isAdminUser(data.user)) return { ok: false }

  return {
    ok: true,
    refreshed: {
      access: data.session.access_token,
      refresh: data.session.refresh_token,
      expiresIn: data.session.expires_in ?? 3600,
    },
  }
}

function withRefreshedCookies(res: NextResponse, session: Session) {
  if (session.ok && session.refreshed) {
    res.cookies.set(ACCESS_COOKIE, session.refreshed.access, cookieOptions(session.refreshed.expiresIn))
    res.cookies.set(REFRESH_COOKIE, session.refreshed.refresh, cookieOptions(60 * 60 * 24 * 7))
  }
  return res
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // ── Admin pages: server-side gate (UI is client-rendered) ──
  if (pathname.startsWith('/dashboard')) {
    const session = await checkAdmin(request)
    if (!session.ok) {
      const res = NextResponse.redirect(new URL('/admin/login', request.url))
      res.cookies.delete(ACCESS_COOKIE)
      res.cookies.delete(REFRESH_COOKIE)
      return res
    }
    return withRefreshedCookies(NextResponse.next(), session)
  }

  // ── API: block foreign browser origins ──
  // NOTE: Origin/Referer can be forged by non-browser clients, so this only
  // stops other websites from using the API from a visitor's browser. Real
  // protection = admin auth below + rate limits + Supabase RLS.
  const origin = request.headers.get('origin')
  const referer = request.headers.get('referer')
  const isInternal =
    !!process.env.INTERNAL_API_SECRET &&
    request.headers.get('x-internal-secret') === process.env.INTERNAL_API_SECRET

  if (!isInternal) {
    if (!origin && !referer) return json(403, 'Direct API access not allowed')
    if (origin && !isAllowedOrigin(origin, request)) return json(403, 'Forbidden')
    if (!origin && referer) {
      let refOrigin = ''
      try { refOrigin = new URL(referer).origin } catch { /* invalid */ }
      if (!isAllowedOrigin(refOrigin, request)) return json(403, 'Forbidden')
    }
  }

  // ── Admin API ──
  if (pathname.startsWith('/api/admin/')) {
    // CSRF: state-changing admin calls must come from our own origin.
    if (request.method !== 'GET' && request.method !== 'HEAD' && !isInternal) {
      if (!origin || !isAllowedOrigin(origin, request)) return json(403, 'Forbidden')
    }

    if (PUBLIC_ADMIN_API.has(pathname)) return NextResponse.next()

    const session = await checkAdmin(request)
    if (!session.ok) return json(401, 'Unauthorized')
    return withRefreshedCookies(NextResponse.next(), session)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/api/:path*', '/dashboard/:path*'],
}
