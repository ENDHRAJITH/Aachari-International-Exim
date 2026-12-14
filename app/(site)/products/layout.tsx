import { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/seo'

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

export default function ProductsLayout({
  children
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}