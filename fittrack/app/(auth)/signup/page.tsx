import type { Metadata } from 'next'
import { SignupForm } from '@/components/auth/auth-forms'

export const metadata: Metadata = { title: 'Create account' }

export default function SignupPage() {
  return (
    <>
      <h1 className="text-2xl font-bold">Create your account</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Your personal coach for training, food, sleep and recovery.</p>
      <SignupForm />
    </>
  )
}
