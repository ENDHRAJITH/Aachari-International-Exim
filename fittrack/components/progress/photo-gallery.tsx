'use client'
import { useRef, useState, useTransition } from 'react'
import { Camera, Columns2, ImageOff, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { createClient } from '@/lib/supabase/client'
import { deletePhoto, recordPhoto } from '@/lib/actions/tracking'
import { runAction } from '@/lib/client/action'
import type { ProgressPhoto } from '@/lib/types'

const MAX_BYTES = 8 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic']

export function PhotoGallery({ photos, userId, today }: { photos: ProgressPhoto[]; userId: string; today: string }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [pose, setPose] = useState<ProgressPhoto['pose']>('front')
  const [date, setDate] = useState(today)
  const [uploading, setUploading] = useState(false)
  const [pending, start] = useTransition()
  const [compare, setCompare] = useState<string[]>([])
  const [viewing, setViewing] = useState<ProgressPhoto | null>(null)

  async function upload(e: React.FormEvent) {
    e.preventDefault()
    if (!file) return
    if (!navigator.onLine) { toast.error("You're offline — the photo was not uploaded."); return }
    if (!TYPES.includes(file.type)) { toast.error('Use a JPG, PNG, WEBP or HEIC image.'); return }
    if (file.size > MAX_BYTES) { toast.error('Photo is larger than 8 MB.'); return }
    setUploading(true)
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
    const path = `${userId}/${date}-${pose}-${crypto.randomUUID()}.${ext}`
    const { error } = await createClient().storage.from('progress-photos').upload(path, file, { contentType: file.type, upsert: false })
    if (error) { setUploading(false); toast.error(`Upload failed: ${error.message}`); return }
    const res = await runAction(() => recordPhoto({ storage_path: path, taken_on: date, pose }))
    setUploading(false)
    if (res.ok) { setFile(null); if (fileRef.current) fileRef.current.value = '' }
  }

  const toggleCompare = (id: string) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c.slice(-1), id]))
  const comparing = photos.filter((p) => compare.includes(p.id)).sort((a, b) => a.taken_on.localeCompare(b.taken_on))

  return (
    <div className="space-y-4">
      <form onSubmit={upload} className="grid gap-3 rounded-2xl bg-card-2 p-3 sm:grid-cols-[1.5fr_1fr_1fr_auto] sm:items-end">
        <Field label="Photo" htmlFor="p-file">
          <Input id="p-file" ref={fileRef} type="file" accept={TYPES.join(',')} capture="environment" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </Field>
        <Field label="Pose" htmlFor="p-pose">
          <NativeSelect id="p-pose" value={pose} onChange={(e) => setPose(e.target.value as ProgressPhoto['pose'])}>
            <option value="front">Front</option><option value="side">Side</option><option value="back">Back</option><option value="other">Other</option>
          </NativeSelect>
        </Field>
        <Field label="Date" htmlFor="p-date"><Input id="p-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Button type="submit" loading={uploading} disabled={!file}><Upload /> Upload</Button>
      </form>

      {photos.length === 0 ? (
        <EmptyState icon={Camera} title="No photos yet" description="Same spot, same lighting, same time of day — every 2–4 weeks works well." className="py-6" />
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Tap a photo to view. Select two to compare side by side.</span>
            {comparing.length === 2 && <Button size="sm" variant="secondary" onClick={() => setViewing({ ...comparing[0], id: 'compare' })}><Columns2 /> Compare</Button>}
          </div>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {photos.map((p) => (
              <li key={p.id} className="relative overflow-hidden rounded-xl border border-border bg-card-2">
                <button type="button" onClick={() => setViewing(p)} className="block aspect-[3/4] w-full" aria-label={`View ${p.pose} photo from ${p.taken_on}`}>
                  {p.signed_url
                    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs; no optimisation wanted
                    ? <img src={p.signed_url} alt="" className="size-full object-cover" loading="lazy" />
                    : <span className="grid size-full place-items-center text-muted"><ImageOff className="size-5" /></span>}
                </button>
                <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-[11px]">
                  <span className="truncate">{p.taken_on} · {p.pose}</span>
                  <input type="checkbox" checked={compare.includes(p.id)} onChange={() => toggleCompare(p.id)} aria-label="Select for comparison" className="accent-[var(--primary)]" />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={viewing !== null} onOpenChange={(o) => !o && setViewing(null)}>
        {viewing && (
          <DialogContent title={viewing.id === 'compare' ? 'Compare' : `${viewing.taken_on} · ${viewing.pose}`} className="sm:max-w-3xl">
            {viewing.id === 'compare' ? (
              <div className="grid grid-cols-2 gap-2">
                {comparing.map((p) => (
                  <figure key={p.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.signed_url && <img src={p.signed_url} alt={`${p.pose} on ${p.taken_on}`} className="max-h-[65dvh] w-full rounded-xl object-contain" />}
                    <figcaption className="mt-1 text-center text-xs text-muted">{p.taken_on}</figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {viewing.signed_url && <img src={viewing.signed_url} alt={`${viewing.pose} on ${viewing.taken_on}`} className="max-h-[65dvh] w-full rounded-xl object-contain" />}
                <Button variant="destructive" className="w-full" loading={pending} onClick={() => {
                  if (!window.confirm('Delete this photo permanently?')) return
                  const id = viewing.id
                  start(async () => { const r = await runAction(() => deletePhoto(id)); if (r.ok) setViewing(null) })
                }}><Trash2 /> Delete photo</Button>
              </div>
            )}
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
