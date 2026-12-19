import type { Metadata } from 'next'
import { LoginForm } from '@/components/auth/auth-forms'

export const metadata: Metadata = { title: 'Log in' }

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const sp = await searchParams
  const next = typeof sp.next === 'string' ? sp.next : undefined
  const notice = sp.error === 'link' ? 'That link is invalid or has expired. Log in or request a new one.' : sp.reset === '1' ? 'Password updated. Log in with your new password.' : undefined
  return (
    <>
      <h1 className="text-2xl font-bold">Welcome back</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Log in to continue your training.</p>
      <LoginForm next={next} notice={notice} />
    </>
  )
}
