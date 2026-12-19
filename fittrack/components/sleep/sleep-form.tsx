'use client'
import { useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Moon, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, Textarea } from '@/components/ui/input'
import { ChipGroup } from '@/components/forms/unit-inputs'
import { deleteSleep, saveSleep } from '@/lib/actions/tracking'
import { runAction } from '@/lib/client/action'
import type { SleepLog } from '@/lib/types'

const pad = (n: number) => String(n).padStart(2, '0')
const localTime = (iso: string) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }
function shift(isoDay: string, days: number) {
  const [y, m, d] = isoDay.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

export function SleepForm({ today, log, onDone }: { today: string; log?: SleepLog | null; onDone: () => void }) {
  const [date, setDate] = useState(log?.sleep_date ?? today)
  const [bed, setBed] = useState(log ? localTime(log.bedtime) : '23:00')
  const [wake, setWake] = useState(log ? localTime(log.wake_time) : '07:00')
  const [quality, setQuality] = useState<number | undefined>(log?.quality ?? undefined)
  const [notes, setNotes] = useState(log?.notes ?? '')
  const [busy, setBusy] = useState(false)

  // Bedtime after wake-up on the clock means it was the evening before.
  const bedDay = bed > wake ? shift(date, -1) : date
  const bedIso = new Date(`${bedDay}T${bed}`)
  const wakeIso = new Date(`${date}T${wake}`)
  const mins = Math.round((wakeIso.getTime() - bedIso.getTime()) / 60000)

  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault()
      setBusy(true)
      const res = await runAction(() => saveSleep({ sleep_date: date, bedtime: bedIso.toISOString(), wake_time: wakeIso.toISOString(), quality, notes }, log?.id))
      setBusy(false)
      if (res.ok) onDone()
    }}>
      <Field label="Morning of (wake-up date)" htmlFor="s-date"><Input id="s-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Went to bed" htmlFor="s-bed"><Input id="s-bed" type="time" value={bed} onChange={(e) => setBed(e.target.value)} required /></Field>
        <Field label="Woke up" htmlFor="s-wake"><Input id="s-wake" type="time" value={wake} onChange={(e) => setWake(e.target.value)} required /></Field>
      </div>
      <p className="text-sm text-muted">Duration: <span className="font-semibold text-foreground">{mins > 0 ? `${Math.floor(mins / 60)} h ${mins % 60} m` : '—'}</span></p>
      <div><p className="mb-1.5 text-sm font-medium">Quality</p>
        <ChipGroup options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: ['Very poor', 'Poor', 'Okay', 'Good', 'Great'][n - 1] }))} value={quality ? [quality] : []} onChange={(v) => setQuality(v[0])} label="Sleep quality" />
      </div>
      <Field label="Notes (optional)" htmlFor="s-notes"><Textarea id="s-notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Late caffeine, woke up at 3am…" /></Field>
      <Button type="submit" className="w-full" loading={busy} disabled={mins <= 0}>{log ? 'Save changes' : 'Save sleep'}</Button>
    </form>
  )
}

export function SleepLogButton({ today, existing }: { today: string; existing: SleepLog | null }) {
  const params = useSearchParams()
  const router = useRouter()
  const [open, setOpen] = useState(params.get('log') === '1')
  const close = () => { setOpen(false); if (params.get('log')) router.replace('/sleep') }
  return (
    <>
      <Button onClick={() => setOpen(true)}><Moon /> {existing ? 'Edit last night' : 'Log sleep'}</Button>
      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <DialogContent title={existing ? 'Edit sleep' : 'Log sleep'}><SleepForm today={today} log={existing} onDone={close} /></DialogContent>
      </Dialog>
    </>
  )
}

export function SleepRowActions({ log }: { log: SleepLog }) {
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  return (
    <>
      <Button size="icon-sm" variant="ghost" aria-label="Edit" onClick={() => setOpen(true)}><Pencil /></Button>
      <Button size="icon-sm" variant="ghost" className="text-danger" aria-label="Delete" loading={pending}
        onClick={() => { if (window.confirm('Delete this sleep entry?')) start(async () => { await runAction(() => deleteSleep(log.id)) }) }}><Trash2 /></Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Edit sleep"><SleepForm today={log.sleep_date} log={log} onDone={() => setOpen(false)} /></DialogContent>
      </Dialog>
    </>
  )
}
