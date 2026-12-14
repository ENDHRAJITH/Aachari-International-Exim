import { serverError } from '@/lib/apiError'
import { supabase } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

const FULL = `
  *,
  category:categories(*),
  images:product_images(*),
  specs:product_specs(*)
`
const CARD = 'id,name,slug,short_description,hsn_code,is_featured,images:product_images(image_url,is_primary),category:categories(name)'
const MIN = 'id,name,slug'

// Public data → let the CDN cache it (5 min fresh, serve stale while refreshing).
const CACHE = { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' }

/**
 * GET /api/products
 *   ?category=<slug>   filter by category
 *   ?featured=1        featured only
 *   ?limit=<n>         max rows (1–200)
 *   ?fields=min|card   smaller payloads (dropdowns / cards); default = full
 *   ?fresh=1           bypass CDN cache (admin)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl
    const category = searchParams.get('category')
    const featured = searchParams.get('featured') === '1'
    const limit = Math.min(Math.max(Number(searchParams.get('limit')) || 0, 0), 200)
    const fields = searchParams.get('fields')
    const select = fields === 'min' ? MIN : fields === 'card' || featured ? CARD : FULL

    let query = supabase
      .from('products')
      .select(select)
      .eq('is_active', true)
      .order('sort_order', { ascending: true })

    if (featured) query = query.eq('is_featured', true)
    if (limit) query = query.limit(limit)

    if (category) {
      const { data: categoryData } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', category)
        .maybeSingle()

      if (categoryData) query = query.eq('category_id', categoryData.id)
    }

    const { data, error } = await query
    if (error) return serverError(error)

    // Admin screens pass ?fresh=1 so edits show immediately (separate cache key, never stored).
    const headers = searchParams.get('fresh') === '1' ? { 'Cache-Control': 'no-store' } : CACHE
    return NextResponse.json({ success: true, data }, { headers })
  } catch (error) {
    return serverError(error)
  }
}
