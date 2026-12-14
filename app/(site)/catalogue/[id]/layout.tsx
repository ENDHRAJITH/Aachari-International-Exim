import type { Metadata } from 'next'
import { supabase } from '@/lib/supabase'

const isSafeId = (v: string) => /^[A-Za-z0-9_-]{1,64}$/.test(v)

// /catalogue/[id] shows the same product as /products/[slug]. Point search
// engines at the product page as the canonical URL so the two don't compete
// as duplicate content (without this, the page inherited the homepage canonical).
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  if (!isSafeId(id)) return { title: 'Product', robots: { index: false, follow: true } }

  const { data } = await supabase
    .from('products')
    .select('name, slug, short_description')
    .eq('id', id)
    .eq('is_active', true)
    .maybeSingle()

  if (!data) return { title: 'Product', robots: { index: false, follow: true } }

  return {
    title: `${data.name} — Catalogue`,
    description:
      data.short_description ||
      `${data.name} from the Aachari International Exim export catalogue — specs, HSN code and enquiries.`,
    alternates: { canonical: `https://aachariexim.com/products/${data.slug}` },
  }
}

export default function CatalogueItemLayout({ children }: { children: React.ReactNode }) {
  return children
}
