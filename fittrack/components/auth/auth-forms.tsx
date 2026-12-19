'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { toast } from 'sonner'
import { MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { loginSchema, newPasswordSchema, resetRequestSchema, signupSchema } from '@/lib/validation'
import { requestPasswordReset, signIn, signUp, updatePassword } from '@/lib/actions/auth'
import { runAction } from '@/lib/client/action'
import { useRouter } from 'next/navigation'

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const form = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })
  const { errors, isSubmitting } = form.formState
  return (
    <form className="space-y-4" noValidate onSubmit={form.handleSubmit(async (v) => { await runAction(() => signIn(v, next), { silent: true }) })}>
      {notice && <p className="rounded-xl bg-secondary/10 p-3 text-sm text-secondary">{notice}</p>}
      <Field label="Email" htmlFor="email" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...form.register('email')} />
      </Field>
      <Field label="Password" htmlFor="password" error={errors.password?.message}>
        <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...form.register('password')} />
      </Field>
      <div className="text-right text-sm"><Link className="text-primary hover:underline" href="/forgot-password">Forgot password?</Link></div>
      <Button type="submit" className="w-full" loading={isSubmitting}>Log in</Button>
      <p className="text-center text-sm text-muted">New here? <Link className="font-medium text-primary hover:underline" href="/signup">Create an account</Link></p>
    </form>
  )
}

export function SignupForm() {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const form = useForm<z.infer<typeof signupSchema>>({ resolver: zodResolver(signupSchema), defaultValues: { fullName: '', email: '', password: '' } })
  const { errors, isSubmitting } = form.formState
  if (sentTo) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-center">
        <MailCheck className="mx-auto mb-3 size-10 text-primary" aria-hidden />
        <p className="font-semibold">Check your inbox</p>
        <p className="mt-1 text-sm text-muted">We sent a confirmation link to <span className="text-foreground">{sentTo}</span>. Open it to finish setting up your account.</p>
        <Link className="mt-4 inline-block text-sm text-primary hover:underline" href="/login">Back to login</Link>
      </div>
    )
  }
  return (
    <form className="space-y-4" noValidate onSubmit={form.handleSubmit(async (v) => {
      const res = await runAction(() => signUp(v), { silent: true })
      if (res.ok) setSentTo(v.email)
    })}>
      <Field label="Name" htmlFor="fullName" error={errors.fullName?.message}>
        <Input id="fullName" autoComplete="name" aria-invalid={!!errors.fullName} {...form.register('fullName')} />
      </Field>
      <Field label="Email" htmlFor="email" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...form.register('email')} />
      </Field>
      <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters">
        <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...form.register('password')} />
      </Field>
      <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
      <p className="text-center text-sm text-muted">Already have an account? <Link className="font-medium text-primary hover:underline" href="/login">Log in</Link></p>
    </form>
  )
}

export function ForgotPasswordForm() {
  const [done, setDone] = useState(false)
  const form = useForm<z.infer<typeof resetRequestSchema>>({ resolver: zodResolver(resetRequestSchema), defaultValues: { email: '' } })
  const { errors, isSubmitting } = form.formState
  return (
    <form className="space-y-4" noValidate onSubmit={form.handleSubmit(async (v) => {
      const res = await runAction(() => requestPasswordReset(v))
      if (res.ok) setDone(true)
    })}>
      <Field label="Email" htmlFor="email" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...form.register('email')} />
      </Field>
      <Button type="submit" className="w-full" loading={isSubmitting} disabled={done}>{done ? 'Email sent' : 'Send reset link'}</Button>
      <p className="text-center text-sm"><Link className="text-primary hover:underline" href="/login">Back to login</Link></p>
    </form>
  )
}

export function ResetPasswordForm() {
  const router = useRouter()
  const form = useForm<z.infer<typeof newPasswordSchema>>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: '', confirm: '' } })
  const { errors, isSubmitting } = form.formState
  return (
    <form className="space-y-4" noValidate onSubmit={form.handleSubmit(async (v) => {
      const res = await runAction(() => updatePassword(v))
      if (res.ok) { toast.success('You can keep using the app with your new password.'); router.push('/dashboard') }
    })}>
      <Field label="New password" htmlFor="password" error={errors.password?.message}>
        <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...form.register('password')} />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" error={errors.confirm?.message}>
        <Input id="confirm" type="password" autoComplete="new-password" aria-invalid={!!errors.confirm} {...form.register('confirm')} />
      </Field>
      <Button type="submit" className="w-full" loading={isSubmitting}>Update password</Button>
    </form>
  )
}
