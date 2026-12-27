import Link from 'next/link'

interface Category {
  id: string
  name: string
  slug: string
}

interface ProductFilterProps {
  categories: Category[]
  /** 'all' on /products, otherwise the slug of the category page being shown. */
  activeCategory: string
  totalCount: number
}

const pill = (active: boolean): React.CSSProperties => ({
  display: 'inline-block',
  padding: '8px 18px',
  borderRadius: '20px',
  border: '1.5px solid',
  borderColor: active ? '#C1622A' : '#E8E0D8',
  backgroundColor: active ? '#C1622A' : '#ffffff',
  color: active ? '#ffffff' : '#1A1A1A',
  fontSize: '13px',
  fontWeight: 500,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  transition: 'all 0.15s',
})

/**
 * Category pills. Real links (not buttons) so search engines can crawl every
 * category page and buyers can open or share them.
 */
export default function ProductFilter({ categories, activeCategory, totalCount }: ProductFilterProps) {
  return (
    <nav
      aria-label="Product categories"
      style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '28px' }}
    >
      <Link
        href="/products"
        style={pill(activeCategory === 'all')}
        aria-current={activeCategory === 'all' ? 'page' : undefined}
      >
        {totalCount > 0 ? `All (${totalCount})` : 'All'}
      </Link>

      {categories.map((cat) => (
        <Link
          key={cat.id}
          href={`/products/category/${encodeURIComponent(cat.slug)}`}
          style={pill(activeCategory === cat.slug)}
          aria-current={activeCategory === cat.slug ? 'page' : undefined}
        >
          {cat.name}
        </Link>
      ))}
    </nav>
  )
}
