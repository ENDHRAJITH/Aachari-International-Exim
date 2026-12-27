import { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/seo'
import ProductFilter from '@/components/products/ProductFilter'
import CategorySections from '@/components/products/CategorySections'
import { getProductCatalog } from '@/lib/productCatalog'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Export Products from India',
  description: 'Browse our full range of export products — onions, moringa powder, rice, grains, and handicrafts. A diverse range of Indian products exported to global market.',
  keywords: 'export products India, agricultural export catalog, onion exporter, moringa powder export, rice exporter India',
  openGraph: {
    images: OG_IMAGES,
    title: 'Our Products | Aachari International Exim',
    description: 'A diverse range of Indian products exported to global market.',
    url: 'https://aachariexim.com/products',
    siteName: 'Aachari International Exim',
    type: 'website'
  },
  alternates: {
    canonical: 'https://aachariexim.com/products'
  }
}

export default async function ProductsPage() {
  const { products, categories } = await getProductCatalog()

  return (
    <div style={{ maxWidth: '1800px', margin: '0 auto', padding: '120px 24px 40px' }}>
      <h1 style={{ fontSize: '28px', fontWeight: 700, color: '#1A1A1A', marginBottom: '8px', marginTop: '70px' }}>
        Our Products
      </h1>
      <p style={{ color: '#6B6B6B', marginBottom: '28px' }}>
        A diverse range of Indian products exported to global market
      </p>

      <ProductFilter categories={categories} activeCategory="all" totalCount={products.length} />

      <CategorySections categories={categories} products={products} />
    </div>
  )
}
