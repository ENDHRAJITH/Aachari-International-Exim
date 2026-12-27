import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import ProductGrid from './ProductGrid'
import type { CatalogCategory, CatalogProduct } from '@/lib/productCatalog'

/** How many products each category shows on the "All" page before "View all". */
const PREVIEW_COUNT = 4

interface CategorySectionsProps {
  categories: CatalogCategory[]
  products: CatalogProduct[]
}

/**
 * The "All" view of /products: one section per category (admin order), each
 * with a heading, a short preview of its products and a link to the full
 * category page. Products without a category are listed at the end.
 */
export default function CategorySections({ categories, products }: CategorySectionsProps) {
  const byCategory = new Map<string, CatalogProduct[]>()
  const uncategorised: CatalogProduct[] = []
  const known = new Set(categories.map((c) => c.id))

  for (const p of products) {
    const id = p.category_id ?? p.category?.id
    if (id && known.has(id)) {
      const list = byCategory.get(id) ?? []
      list.push(p)
      byCategory.set(id, list)
    } else {
      uncategorised.push(p)
    }
  }

  const sections = categories.filter((c) => (byCategory.get(c.id)?.length ?? 0) > 0)

  if (sections.length === 0 && uncategorised.length === 0) {
    return <ProductGrid products={[]} />
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '56px' }}>
      {sections.map((cat) => {
        const list = byCategory.get(cat.id) ?? []
        const href = `/products/category/${encodeURIComponent(cat.slug)}`
        return (
          <section key={cat.id} aria-labelledby={`cat-${cat.id}`}>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: '16px',
                flexWrap: 'wrap',
                borderBottom: '1px solid #E8E0D8',
                paddingBottom: '12px',
                marginBottom: '20px',
              }}
            >
              <div style={{ minWidth: 0, maxWidth: '760px' }}>
                <h2 id={`cat-${cat.id}`} style={{ fontSize: '22px', fontWeight: 700, color: '#1A1A1A', margin: 0 }}>
                  <Link href={href} style={{ color: 'inherit', textDecoration: 'none' }}>
                    {cat.name}
                  </Link>
                  <span style={{ marginLeft: '10px', fontSize: '14px', fontWeight: 500, color: '#9B9B9B' }}>
                    {list.length} {list.length === 1 ? 'product' : 'products'}
                  </span>
                </h2>
                {cat.description && (
                  <p
                    style={{
                      margin: '6px 0 0',
                      color: '#6B6B6B',
                      fontSize: '14px',
                      lineHeight: 1.5,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {cat.description}
                  </p>
                )}
              </div>
              <Link
                href={href}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: '#C1622A',
                  fontSize: '14px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                View all {cat.name}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <ProductGrid products={list.slice(0, PREVIEW_COUNT)} />
          </section>
        )
      })}

      {uncategorised.length > 0 && (
        <section aria-labelledby="cat-other">
          <h2
            id="cat-other"
            style={{
              fontSize: '22px',
              fontWeight: 700,
              color: '#1A1A1A',
              margin: '0 0 20px',
              borderBottom: '1px solid #E8E0D8',
              paddingBottom: '12px',
            }}
          >
            Other Products
          </h2>
          <ProductGrid products={uncategorised} />
        </section>
      )}
    </div>
  )
}
