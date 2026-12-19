import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getUser } from '@/lib/supabase/server'
import { ResetPasswordForm } from '@/components/auth/auth-forms'

export const metadata: Metadata = { title: 'Choose a new password' }

export default async function ResetPasswordPage() {
  // The email link signs the user in via /auth/callback first; without a session the link was invalid.
  if (!(await getUser())) redirect('/login?error=link')
  return (
    <>
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Use at least 8 characters.</p>
      <ResetPasswordForm />
    </>
  )
}
