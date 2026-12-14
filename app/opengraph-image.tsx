import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Social preview (WhatsApp, LinkedIn, Facebook, X, Google Discover) for every
// page that doesn't set its own image. Generated at build time.
export const alt = 'Aachari International Exim — Agro, Rice, Textiles & Handicrafts exporter from India'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image() {
  const logo = await readFile(join(process.cwd(), 'public/123.jpeg'))
  const logoSrc = `data:image/jpeg;base64,${logo.toString('base64')}`

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          background: 'linear-gradient(135deg, #F7F1E3 0%, #F1E6CF 100%)',
          padding: '0 80px',
          gap: 64,
        }}
      >
        <img src={logoSrc} width={380} height={380} alt="" style={{ borderRadius: 24 }} />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ fontSize: 26, letterSpacing: 6, color: '#C1622A', fontWeight: 700 }}>
            MERCHANT EXPORTER · INDIA
          </div>
          <div style={{ fontSize: 64, fontWeight: 800, color: '#1A1A1A', lineHeight: 1.1, marginTop: 18 }}>
            Aachari International Exim
          </div>
          <div style={{ fontSize: 32, color: '#4A4036', marginTop: 24, lineHeight: 1.35 }}>
            Agro &amp; Organic · Rice · Textiles · Handicrafts
          </div>
          <div style={{ display: 'flex', gap: 14, marginTop: 36 }}>
            {['APEDA', 'FSSAI', 'IEC'].map((t) => (
              <div
                key={t}
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#C1622A',
                  border: '2px solid #C1622A',
                  borderRadius: 999,
                  padding: '6px 20px',
                }}
              >
                {t}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 26, color: '#6B5E4E', marginTop: 36 }}>aachariexim.com</div>
        </div>
      </div>
    ),
    size
  )
}
