'use client'
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Dumbbell, LogOut, Menu } from 'lucide-react'
import { cn } from '@/lib/utils'
import { signOut } from '@/lib/actions/auth'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { isActive, MOBILE_TABS, NAV_SECTIONS } from './nav-items'

function NavList({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="space-y-5">
      {NAV_SECTIONS.map((section) => (
        <div key={section.label}>
          <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted/80">{section.label}</p>
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const active = isActive(pathname, item.href, 'exact' in item ? item.exact : false)
              const Icon = item.icon
              return (
                <li key={item.href}>
                  <Link href={item.href} onClick={onNavigate} aria-current={active ? 'page' : undefined}
                    className={cn('flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                      active ? 'bg-primary/12 text-primary' : 'text-muted hover:bg-card-2 hover:text-foreground')}>
                    <Icon className="size-4.5" aria-hidden />
                    {item.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      <form action={signOut}>
        <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted hover:bg-card-2 hover:text-foreground">
          <LogOut className="size-4.5" aria-hidden /> Log out
        </button>
      </form>
    </nav>
  )
}

export function AppShell({ children, userName }: { children: React.ReactNode; userName: string }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r border-border bg-card/40 px-3 py-5 lg:block">
        <Link href="/dashboard" className="mb-6 flex items-center gap-2 px-3">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Dumbbell className="size-5" aria-hidden /></span>
          <span className="text-lg font-bold tracking-tight">FitTrack AI</span>
        </Link>
        <NavList pathname={pathname} />
        <p className="mt-6 truncate px-3 text-xs text-muted">Signed in as {userName}</p>
      </aside>

      <div className="min-w-0">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/85 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Dumbbell className="size-4" aria-hidden /></span>
            <span className="font-bold tracking-tight">FitTrack AI</span>
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">{children}</main>
      </div>

      {/* Mobile bottom navigation */}
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur safe-bottom lg:hidden">
        <ul className="grid grid-cols-5">
          {MOBILE_TABS.map((t) => {
            const active = isActive(pathname, t.href)
            const Icon = t.icon
            return (
              <li key={t.href}>
                <Link href={t.href} aria-current={active ? 'page' : undefined}
                  className={cn('flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium', active ? 'text-primary' : 'text-muted')}>
                  <Icon className="size-5" aria-hidden />{t.label}
                </Link>
              </li>
            )
          })}
          <li>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger className="flex w-full flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted">
                <Menu className="size-5" aria-hidden />More
              </DialogTrigger>
              <DialogContent title="Menu">
                <NavList pathname={pathname} onNavigate={() => setOpen(false)} />
              </DialogContent>
            </Dialog>
          </li>
        </ul>
      </nav>
    </div>
  )
}
