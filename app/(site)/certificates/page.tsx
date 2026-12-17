import { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/seo'
import CertificatesSection from '@/components/certificates/CertificatesSection'
import { getCertificates } from '@/lib/data'
import { getSiteSettings } from '@/lib/siteSettings'
import { notFound } from 'next/navigation'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'APEDA & FSSAI Certified Exporter',
  description: 'APEDA, FSSAI, ISO certified India based export company.',
  openGraph: {
    images: OG_IMAGES,
    title: 'Certificates | Aachari International Exim',
    description: 'APEDA, FSSAI, ISO certified India based export company.',
    url: 'https://aachariexim.com/certificates',
  },
  alternates: {
    canonical: 'https://aachariexim.com/certificates'
  }
}

export default async function CertificatesPage() {
  // Hidden from the public site unless turned on in Admin → Certificates.
  if (!(await getSiteSettings()).showCertificates) notFound()
  const certificates = await getCertificates()
  return (
    <div style={{  }}>
      <CertificatesSection mode="full" initialCertificates={certificates as any} />
    </div>
  )
}