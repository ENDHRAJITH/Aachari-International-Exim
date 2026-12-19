import { getAppContext } from '@/lib/data/context'
import { AppShell } from '@/components/layout/app-shell'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAppContext(true)
  const name = ctx.profile?.full_name || ctx.user.email || 'you'
  return <AppShell userName={name}>{children}</AppShell>
}
