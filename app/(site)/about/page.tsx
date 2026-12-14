import { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/seo'
import AboutFull from '@/components/About/AboutFull'
import TradeNetwork from '@/components/TradeNetwork'

export const metadata: Metadata = {
  title: 'About Us — Merchant Exporter, India',
  description: 'Aachari International Exim — an India based agricultural export company specializing in onions, moringa powder, rice, and handicrafts.',
  openGraph: {
    images: OG_IMAGES,
    title: 'About Us | Aachari International Exim',
    description: 'India based agricultural export company specializing in onions, moringa powder, rice, and handicrafts.',
    url: 'https://aachariexim.com/about',
  },
  alternates: {
    canonical: 'https://aachariexim.com/about'
  }
}

export default function AboutPage() {
  return (
    <div style={{  marginTop:'20px'}}>
      <AboutFull />
      <TradeNetwork/>
    </div>
  )
}