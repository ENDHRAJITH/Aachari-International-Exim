import { NextRequest } from 'next/server'

/** Client IP for rate limiting. On Vercel, x-real-ip is set by the platform and
 *  can't be spoofed by the client; x-forwarded-for's first entry can be. */
export function getIP(request: NextRequest): string {
  const realIP = request.headers.get('x-real-ip')
  if (realIP) return realIP.trim()

  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    // Last hop is the one added by the closest (trusted) proxy.
    const parts = forwarded.split(',').map((s) => s.trim()).filter(Boolean)
    if (parts.length) return parts[parts.length - 1]
  }

  return '127.0.0.1'
}
