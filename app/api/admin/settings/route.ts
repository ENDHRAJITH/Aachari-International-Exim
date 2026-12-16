import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath, revalidateTag } from 'next/cache'
import { z } from 'zod'
import { SITE_SETTINGS_TAG, readSiteSettings, writeSiteSetting } from '@/lib/siteSettings'

// Admin-only (protected by proxy.ts like every /api/admin/* route).

export async function GET() {
  const settings = await readSiteSettings()
  return NextResponse.json({ success: true, data: settings }, { headers: { 'Cache-Control': 'no-store' } })
}

const Body = z.object({ showCertificates: z.boolean() })

export async function PUT(request: NextRequest) {
  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: 'Invalid settings' }, { status: 400 })
  }

  try {
    await writeSiteSetting('showCertificates', parsed.data.showCertificates)
  } catch (error) {
    console.error('[site_settings] update failed:', error)
    const missingTable = /site_settings|relation|schema cache/i.test(String((error as { message?: string })?.message ?? ''))
    return NextResponse.json(
      {
        success: false,
        error: missingTable
          ? 'Settings table not found. Run supabase/site_settings.sql in Supabase first.'
          : 'Could not save setting',
      },
      { status: 500 }
    )
  }

  // Refresh cached settings and every public page (nav/footer links live in the layout).
  revalidateTag(SITE_SETTINGS_TAG, { expire: 0 })
  revalidatePath('/', 'layout')
  revalidatePath('/api/certificates')
  revalidatePath('/sitemap.xml')

  return NextResponse.json({ success: true, data: await readSiteSettings() })
}
