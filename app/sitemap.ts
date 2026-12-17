import { MetadataRoute } from 'next'
import { supabase } from '@/lib/supabase'
import { getSiteSettings } from '@/lib/siteSettings'

const BASE_URL = 'https://aachariexim.com'

// Rebuild at most once an hour (was: two DB queries on every crawler hit).
export const revalidate = 3600

async function getProducts(): Promise<{ slug: string; updated_at: string | null }[]> {
  try {
    const { data } = await supabase
      .from('products')
      .select('slug, updated_at')
      .eq('is_active', true)
      .order('sort_order')
    return (data ?? []).filter((p) => p.slug)
  } catch {
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, settings] = await Promise.all([getProducts(), getSiteSettings()])

  const latestProductUpdate = products
    .map((p) => (p.updated_at ? new Date(p.updated_at).getTime() : 0))
    .reduce((a, b) => Math.max(a, b), 0)
  const catalogueDate = latestProductUpdate ? new Date(latestProductUpdate) : undefined

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE_URL, changeFrequency: 'weekly', priority: 1.0, lastModified: catalogueDate },
    { url: `${BASE_URL}/products`, changeFrequency: 'weekly', priority: 0.9, lastModified: catalogueDate },
    { url: `${BASE_URL}/catalogue`, changeFrequency: 'weekly', priority: 0.8, lastModified: catalogueDate },
    { url: `${BASE_URL}/catalogue.pdf`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/about`, changeFrequency: 'monthly', priority: 0.8 },
    ...(settings.showCertificates
      ? [{ url: `${BASE_URL}/certificates`, changeFrequency: 'monthly' as const, priority: 0.7 }]
      : []),
    { url: `${BASE_URL}/contact`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/faq`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/payment-terms`, changeFrequency: 'monthly', priority: 0.5 },
  ]

  // Category filters (/products?category=…) are client-side views of /products
  // and canonicalise to it, so they are intentionally NOT listed here.
  const productRoutes: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${BASE_URL}/products/${encodeURIComponent(p.slug)}`,
    lastModified: p.updated_at ? new Date(p.updated_at) : undefined,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  return [...staticRoutes, ...productRoutes]
}
