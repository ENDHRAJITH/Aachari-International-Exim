import 'server-only'
import { unstable_cache } from 'next/cache'
import { supabase } from '@/lib/supabase'

/** Server-side data loaders. Pages that use these set `export const revalidate`,
 *  so the HTML is pre-rendered with data and refreshed in the background (ISR) —
 *  no client-side fetch waterfall, and Google sees the content. */

async function safe<T>(label: string, p: PromiseLike<{ data: T | null; error: unknown }>): Promise<T | []> {
  try {
    const { data, error } = await p
    if (error) {
      console.error(`[data] ${label}:`, error)
      return []
    }
    return data ?? []
  } catch (e) {
    console.error(`[data] ${label}:`, e)
    return []
  }
}

export const getStats = () =>
  safe('stats', supabase.from('stats').select('id,label,number,sort_order').eq('is_active', true).order('sort_order'))

export const getFaqs = () =>
  safe('faqs', supabase.from('faqs').select('id,question,answer,category').eq('is_active', true).order('sort_order'))

export const getCertificates = () =>
  safe(
    'certificates',
    supabase
      .from('certificates')
      .select('*, images:certificate_images(*)')
      .eq('is_active', true)
      .order('sort_order')
      .order('sort_order', { foreignTable: 'certificate_images' })
  )

export async function getFeaturedProducts(limit = 6) {
  const cols = 'id,name,slug,short_description,hsn_code,is_featured,images:product_images(image_url,is_primary),category:categories(name)'
  const featured = await safe(
    'featured products',
    supabase.from('products').select(cols).eq('is_active', true).eq('is_featured', true).order('sort_order').limit(limit)
  )
  if (featured.length > 0) return featured
  return safe('products', supabase.from('products').select(cols).eq('is_active', true).order('sort_order').limit(limit))
}

/** Catalogue grid data. Cached across requests for 5 minutes (the page itself is
 *  dynamic because of ?category=, so without this every visit hit Supabase twice). */
export const getCatalogueData = unstable_cache(
  async () => {
    const [categories, products] = await Promise.all([
      safe('catalogue categories', supabase.from('categories').select('id,name,slug').eq('is_active', true).order('sort_order')),
      safe(
        'catalogue products',
        supabase
          .from('products')
          .select('id,name,hsn_code,category_id,product_images(image_url,is_primary)')
          .eq('is_active', true)
          .order('sort_order')
      ),
    ])
    return { categories, products }
  },
  ['catalogue-data'],
  { revalidate: 300 }
)
