import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import ProductFilter from '@/components/products/ProductFilter'
import ProductGrid from '@/components/products/ProductGrid'
import { getProductCatalog, categoryHref } from '@/lib/productCatalog'
import { jsonLdString } from '@/lib/jsonLd'
import { OG_IMAGES } from '@/lib/seo'

const BASE_URL = 'https://aachariexim.com'

export const revalidate = 60

// Pre-render every active category; new ones still render on demand.
export async function generateStaticParams() {
  const { categories } = await getProductCatalog()
  return categories.filter((c) => c.slug).map((c) => ({ slug: c.slug }))
}

async function findCategory(rawSlug: string) {
  const slug = decodeURIComponent(rawSlug).trim().toLowerCase()
  const catalog = await getProductCatalog()
  const category = catalog.categories.find((c) => c.slug.toLowerCase() === slug)
  if (!category) return null
  const products = catalog.products.filter((p) => (p.category_id ?? p.category?.id) === category.id)
  return { category, products, catalog }
}

function metaDescription(name: string, description: string | null, productNames: string[]) {
  if (description) return description.length > 160 ? `${description.slice(0, 157).trimEnd()}…` : description
  const sample = productNames.slice(0, 4).join(', ')
  return `${name} exported from India by Aachari International Exim${sample ? ` — ${sample}` : ''}. Bulk orders, samples, custom packaging and private labelling available.`
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const found = await findCategory(slug)
  if (!found) return { title: 'Category not found', robots: { index: false, follow: true } }

  const { category, products } = found
  const url = `${BASE_URL}${categoryHref(category.slug)}`
  const title = `${category.name} Exporter from India`
  const description = metaDescription(category.name, category.description, products.map((p) => p.name))

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | Aachari International Exim`,
      description,
      url,
      siteName: 'Aachari International Exim',
      type: 'website',
      images: OG_IMAGES,
    },
  }
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const found = await findCategory(slug)
  if (!found) notFound()

  const { category, products, catalog } = found
  const url = `${BASE_URL}${categoryHref(category.slug)}`

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL },
          { '@type': 'ListItem', position: 2, name: 'Products', item: `${BASE_URL}/products` },
          { '@type': 'ListItem', position: 3, name: category.name, item: url },
        ],
      },
      {
        '@type': 'CollectionPage',
        name: category.name,
        url,
        ...(category.description ? { description: category.description } : {}),
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: products.length,
          itemListElement: products.map((p, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: p.name,
            url: `${BASE_URL}/products/${encodeURIComponent(p.slug)}`,
          })),
        },
      },
    ],
  }

  return (
    <div style={{ maxWidth: '1800px', margin: '0 auto', padding: '120px 24px 40px' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />

      <nav
        aria-label="Breadcrumb"
        style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#9B9B9B', marginTop: '70px', marginBottom: '12px' }}
      >
        <Link href="/" style={{ color: '#9B9B9B', textDecoration: 'none' }}>Home</Link>
        <ChevronRight size={12} aria-hidden="true" />
        <Link href="/products" style={{ color: '#9B9B9B', textDecoration: 'none' }}>Products</Link>
        <ChevronRight size={12} aria-hidden="true" />
        <span aria-current="page" style={{ color: '#1A1A1A' }}>{category.name}</span>
      </nav>

      <h1 style={{ fontSize: '28px', fontWeight: 700, color: '#1A1A1A', marginBottom: '8px' }}>
        {category.name}
      </h1>
      <p style={{ color: '#6B6B6B', marginBottom: '28px', maxWidth: '820px', lineHeight: 1.6 }}>
        {category.description ||
          `${products.length} ${products.length === 1 ? 'product' : 'products'} in ${category.name}, sourced and exported from India.`}
      </p>

      <ProductFilter categories={catalog.categories} activeCategory={category.slug} totalCount={catalog.products.length} />

      <ProductGrid products={products} />
    </div>
  )
}
