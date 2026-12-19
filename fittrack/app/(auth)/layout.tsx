import { Dumbbell } from 'lucide-react'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8 flex items-center gap-2">
        <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground"><Dumbbell className="size-5" aria-hidden /></span>
        <span className="text-xl font-bold tracking-tight">FitTrack AI</span>
      </div>
      {children}
    </main>
  )
}
