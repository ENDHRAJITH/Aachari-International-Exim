import { isSupabaseConfigured } from '@/lib/env'
import { redirect } from 'next/navigation'

export const metadata = { title: 'Setup required' }

export default function SetupPage() {
  if (isSupabaseConfigured) redirect('/dashboard')
  return (
    <main className="mx-auto max-w-xl px-5 py-16">
      <h1 className="text-2xl font-bold">Connect Supabase to start</h1>
      <p className="mt-2 text-muted">FitTrack AI stores your data in your own Supabase project. Two environment variables are missing.</p>
      <ol className="mt-6 list-decimal space-y-3 pl-5 text-sm">
        <li>Create a project at supabase.com and run the SQL files in <code className="rounded bg-card-2 px-1">supabase/migrations</code> (in order) in the SQL editor, or run <code className="rounded bg-card-2 px-1">supabase db push</code>.</li>
        <li>Copy <code className="rounded bg-card-2 px-1">.env.example</code> to <code className="rounded bg-card-2 px-1">.env.local</code> and fill in <code className="rounded bg-card-2 px-1">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="rounded bg-card-2 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.</li>
        <li>Restart the dev server.</li>
      </ol>
    </main>
  )
}
