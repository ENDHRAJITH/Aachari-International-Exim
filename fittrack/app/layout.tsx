import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'
import { Toaster } from 'sonner'
import { ClientEffects } from '@/components/providers/client-effects'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'FitTrack AI', template: '%s · FitTrack AI' },
  description: 'Personal gym coach, workout planner, nutrition, sleep and body transformation tracker.',
  applicationName: 'FitTrack AI',
  appleWebApp: { capable: true, title: 'FitTrack', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { url: '/icons/icon.svg', type: 'image/svg+xml' }],
    apple: '/icons/apple-touch-icon.png',
  },
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#090B10',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get('theme')?.value
  const themeClass = theme === 'light' ? 'light' : theme === 'system' ? 'system' : 'dark'
  return (
    <html lang="en" className={themeClass} suppressHydrationWarning>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <ClientEffects />
        <Toaster position="top-center" theme={themeClass === 'light' ? 'light' : 'dark'} richColors closeButton
          toastOptions={{ style: { background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--foreground)' } }} />
      </body>
    </html>
  )
}
