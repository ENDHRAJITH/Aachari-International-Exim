import { NextResponse } from 'next/server'

// Exchange rates change slowly: fetch from the provider at most once an hour on
// the server and let browsers/CDN cache it, instead of every visitor calling
// open.er-api.com twice (navbar marquee + trade map).
export const revalidate = 3600

export async function GET() {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', { next: { revalidate: 3600 } })
    if (!res.ok) throw new Error(`rates upstream ${res.status}`)
    const data = await res.json()
    if (!data?.rates) throw new Error('rates: invalid format')
    return NextResponse.json(
      { result: 'success', base_code: 'USD', time_last_update_utc: data.time_last_update_utc, rates: data.rates },
      { headers: { 'Cache-Control': 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400' } }
    )
  } catch (error) {
    console.error(error)
    return NextResponse.json({ result: 'error', rates: null }, { status: 502 })
  }
}
