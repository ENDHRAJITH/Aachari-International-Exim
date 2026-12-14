import { Metadata } from 'next'
import CertificatesSection from '@/components/certificates/CertificatesSection'
import { getCertificates } from '@/lib/data'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Certificates | Aachari International Exim',
  description: 'APEDA, FSSAI, ISO certified India based export company.',
  openGraph: {
    title: 'Certificates | Aachari International Exim',
    description: 'APEDA, FSSAI, ISO certified India based export company.',
    url: 'https://aachariexim.com/certificates',
  },
  alternates: {
    canonical: 'https://aachariexim.com/certificates'
  }
}

export default async function CertificatesPage() {
  const certificates = await getCertificates()
  return (
    <div style={{  }}>
      <CertificatesSection mode="full" initialCertificates={certificates as any} />
    </div>
  )
}