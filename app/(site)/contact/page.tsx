import { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/seo'
import Contact from '@/components/Contact/Contact'

export const metadata: Metadata = {
  title: 'Contact Us for Bulk Export Enquiries',
  description: 'Get in touch with Aachari International Exim for bulk export enquiries, pricing, and product samples. We respond within 24 hours.',
  openGraph: {
    images: OG_IMAGES,
    title: 'Contact Us | Aachari International Exim',
    description: 'Get in touch for bulk export enquiries, pricing, and product samples. We respond within 24 hours.',
    url: 'https://aachariexim.com/contact',
  },
  alternates: {
    canonical: 'https://aachariexim.com/contact'
  }
}

export default function ContactPage() {
  return (
    <div style={{  }}>
      <Contact />
    </div>
  )
}