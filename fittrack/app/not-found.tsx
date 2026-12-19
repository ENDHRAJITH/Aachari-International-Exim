import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-5xl font-bold text-primary">404</p>
      <h1 className="mt-2 text-xl font-semibold">Page not found</h1>
      <Link href="/dashboard" className="mt-6 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Go to dashboard</Link>
    </main>
  )
}
