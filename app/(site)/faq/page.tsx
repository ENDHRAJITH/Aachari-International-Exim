import { jsonLdString } from '@/lib/jsonLd'
import { OG_IMAGES } from '@/lib/seo'
import { Metadata } from 'next'
import FAQ from '@/components/FAQ/FAQ'
import { getFaqs } from '@/lib/data'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Frequently Asked Questions (FAQ)',
  description: 'Find answers to common questions regarding Indian agricultural exports, B2B minimum order quantities (MOQ), APEDA & FSSAI certificates, shipping terms (FOB/CIF), and payment methods.',
  keywords: [
    'agro export FAQ',
    'moringa powder MOQ',
    'export payment terms',
    'APEDA certificate India',
    'aachari exim faq'
  ],
  alternates: {
    canonical: 'https://aachariexim.com/faq'
  },
  openGraph: {
    images: OG_IMAGES,
    title: 'Frequently Asked Questions (FAQ) | Aachari International Exim',
    description: 'Find answers to common questions regarding Indian agro exports, B2B order MOQ, shipping terms, and certificates.',
    url: 'https://aachariexim.com/faq',
    siteName: 'Aachari International Exim',
    type: 'website'
  }
}

export default async function FAQPage() {
  const faqs = await getFaqs()

  const jsonLdFaq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: (faqs as any[]).map((f: any) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer
      }
    }))
  }

  return (
    <>
      {faqs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLdFaq) }}
        />
      )}
      <div>
        <FAQ initialFaqs={faqs as any} />
      </div>
    </>
  )
}