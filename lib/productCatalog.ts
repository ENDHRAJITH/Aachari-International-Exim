import 'server-only'
import { cache } from 'react'
import { supabase } from '@/lib/supabase'
import { sortByCategory } from '@/lib/sortByCategory'

export interface CatalogCategory {
  id: string
  name: string
  slug: string
  description: string | null
}

export interface CatalogProduct {
  id: string
  name: string
  slug: string
  hsn_code: string | null
  short_description: string | null
  category_id: string | null
  category: { id: string; name: string; slug: string } | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  images: any[]
}

/**
 * Active categories (admin order) and active products, grouped by category.
 * Shared by /products and /products/category/[slug]; React cache() makes
 * generateMetadata and the page share one query per request.
 */
export const getProductCatalog = cache(async () => {
  try {
    const [productsRes, categoriesRes] = await Promise.all([
      supabase
        .from('products')
        .select(
          'id,name,slug,hsn_code,short_description,category_id,category:categories(id,name,slug),images:product_images(image_url,is_primary,alt_text,sort_order)'
        )
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('categories')
        .select('id,name,slug,description')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
    ])
    if (productsRes.error) console.error('[catalog] products:', productsRes.error.message)
    if (categoriesRes.error) console.error('[catalog] categories:', categoriesRes.error.message)

    const categories = (categoriesRes.data ?? []) as CatalogCategory[]
    const products = sortByCategory(
      (productsRes.data ?? []) as unknown as CatalogProduct[],
      categories,
      (p) => p.category_id ?? p.category?.id
    )
    return { categories, products }
  } catch (err) {
    console.error('[catalog] failed:', err)
    return { categories: [] as CatalogCategory[], products: [] as CatalogProduct[] }
  }
})

export const categoryHref = (slug: string) => `/products/category/${encodeURIComponent(slug)}`
