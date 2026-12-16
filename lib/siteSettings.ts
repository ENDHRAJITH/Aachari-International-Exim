import 'server-only'
import { unstable_cache } from 'next/cache'
import { supabaseAdmin } from '@/lib/supabase'

export const SITE_SETTINGS_TAG = 'site-settings'

export interface SiteSettings {
  /** Show the Certificates page, nav/footer links and API on the public site. */
  showCertificates: boolean
}

/** Defaults are used when the table/row doesn't exist yet. Certificates: OFF. */
export const DEFAULT_SETTINGS: SiteSettings = { showCertificates: false }

const KEYS: Record<keyof SiteSettings, string> = { showCertificates: 'show_certificates' }

export async function readSiteSettings(): Promise<SiteSettings> {
  try {
    const { data, error } = await supabaseAdmin
      .from('site_settings')
      .select('key, value')
      .in('key', Object.values(KEYS))
    if (error) throw error
    const map = new Map((data ?? []).map((r) => [r.key as string, r.value]))
    return {
      showCertificates: map.get(KEYS.showCertificates) === true,
    }
  } catch (e) {
    console.error('[site_settings] falling back to defaults:', e)
    return DEFAULT_SETTINGS
  }
}

/** Cached for public pages; the admin toggle invalidates the tag immediately. */
export const getSiteSettings = unstable_cache(readSiteSettings, ['site-settings'], {
  tags: [SITE_SETTINGS_TAG],
  revalidate: 300,
})

export async function writeSiteSetting(key: keyof SiteSettings, value: boolean) {
  const { error } = await supabaseAdmin
    .from('site_settings')
    .upsert({ key: KEYS[key], value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
  if (error) throw error
}
