import { loginLimiter } from '@/lib/ratelimit'
import { getIP } from '@/lib/getIP'
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  SESSION_FLAG,
  authClient,
  cookieOptions,
  isAdminUser,
} from '@/lib/adminAuth'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const LoginBody = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
})

export async function POST(request: NextRequest) {
  try {
    // Rate limit — 10 attempts / 15 min / IP. If Redis is down, fail closed.
    const ip = getIP(request)
    let allowed = false
    try {
      allowed = (await loginLimiter.limit(ip)).success
    } catch (e) {
      console.error('login rate limiter unavailable:', e)
      return NextResponse.json(
        { success: false, error: 'Login is temporarily unavailable. Please try again shortly.' },
        { status: 503 }
      )
    }
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many login attempts. Please try again after 15 minutes.' },
        { status: 429 }
      )
    }

    const parsed = LoginBody.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required' },
        { status: 400 }
      )
    }

    const supabase = authClient()
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data)

    // Same message for wrong password and non-admin accounts.
    if (error || !data.user || !data.session || !isAdminUser(data.user)) {
      if (data?.session) await supabase.auth.signOut().catch(() => {})
      return NextResponse.json(
        { success: false, error: 'Invalid credentials' },
        { status: 401 }
      )
    }

    const res = NextResponse.json({
      success: true,
      message: 'Login successful',
      // Not a secret: the real tokens are httpOnly cookies the browser JS can't read.
      token: SESSION_FLAG,
      admin: { id: data.user.id, email: data.user.email },
    })
    res.cookies.set(ACCESS_COOKIE, data.session.access_token, cookieOptions(data.session.expires_in ?? 3600))
    res.cookies.set(REFRESH_COOKIE, data.session.refresh_token, cookieOptions(60 * 60 * 24 * 7))
    return res
  } catch (error) {
    console.error('POST /api/admin/login error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
