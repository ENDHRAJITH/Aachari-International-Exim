'use client'
import { useEffect, useRef, useState } from 'react'
import { Bot, Send, Square, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useCoachStore, type CoachMsg } from '@/lib/client/coach-store'

type Msg = CoachMsg
const PROMPTS = [
  'How did my training go this week?',
  'Am I eating enough protein? Give me veg-friendly ideas.',
  'Should I increase weight on any exercises next session?',
  'My sleep has been poor — how should I adjust training?',
  'Plan my meals for tomorrow around my targets.',
]

/** Minimal formatting: paragraphs, bullets and **bold** — rendered as React nodes, never raw HTML. */
function Rich({ text }: { text: string }) {
  const bold = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p))
  const blocks = text.split(/\n{2,}/)
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split('\n')
        if (lines.every((l) => /^\s*([-*•]|\d+\.)\s+/.test(l))) {
          return <ul key={i} className="my-1.5 list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{bold(l.replace(/^\s*([-*•]|\d+\.)\s+/, ''))}</li>)}</ul>
        }
        return <p key={i} className="my-1.5 whitespace-pre-wrap">{bold(b.replace(/^#+\s*/gm, ''))}</p>
      })}
    </>
  )
}

export function CoachChat({ enabled }: { enabled: boolean }) {
  const messages = useCoachStore((s) => s.messages)
  const setMessages = useCoachStore((s) => s.set)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [messages])

  async function ask(text: string) {
    const q = text.trim()
    if (!q || busy) return
    if (!navigator.onLine) { setMessages((m) => [...m, { role: 'user', content: q }, { role: 'assistant', content: '', error: true, notice: "You're offline. The coach needs a connection." }]); return }
    const history = [...messages.filter((m) => !m.error && m.content), { role: 'user' as const, content: q }].slice(-20)
    setMessages((m) => [...m, { role: 'user', content: q }, { role: 'assistant', content: '' }])
    setInput('')
    setBusy(true)
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const patch = (fn: (m: Msg) => Msg) => setMessages((all) => [...all.slice(0, -1), fn(all[all.length - 1])])
    try {
      const res = await fetch('/api/coach', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }), signal: ctrl.signal })
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: 'The coach is unavailable right now.' }))
        patch((m) => ({ ...m, error: true, notice: err.error ?? 'The coach is unavailable right now.' }))
        return
      }
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let buf = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.trim()) continue
          const ev = JSON.parse(line) as { t: string; v?: string }
          if (ev.t === 'text') patch((m) => ({ ...m, content: m.content + (ev.v ?? '') }))
          else if (ev.t === 'reset') patch((m) => ({ ...m, content: '' }))
          else if (ev.t === 'notice') patch((m) => ({ ...m, notice: ev.v }))
          else if (ev.t === 'error') patch((m) => ({ ...m, error: true, notice: ev.v }))
        }
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') patch((m) => ({ ...m, error: true, notice: 'Connection lost. Please try again.' }))
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  return (
    <Card className="flex min-h-[60dvh] flex-col p-0 sm:p-0">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-semibold"><Bot className="size-4 text-primary" aria-hidden /> Coach</p>
        {messages.length > 0 && <Button size="sm" variant="ghost" disabled={busy} onClick={() => setMessages(() => [])}><Trash2 /> Clear</Button>}
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {!enabled && (
          <div className="rounded-xl bg-warning/10 p-3 text-sm text-warning">
            The AI coach isn&apos;t configured (no <code>ANTHROPIC_API_KEY</code> on the server). The rule-based insights alongside still work from your logs.
          </div>
        )}
        {enabled && messages.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted">Ask about your training, food, sleep or recovery. The coach sees your recent logs.</p>
            <div className="flex flex-wrap gap-2">
              {PROMPTS.map((p) => <button key={p} type="button" onClick={() => ask(p)} className="rounded-xl border border-border bg-card-2 px-3 py-2 text-left text-sm hover:border-primary">{p}</button>)}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={cn('max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm', m.role === 'user' ? 'ml-auto bg-primary text-primary-foreground' : 'bg-card-2')}>
            {m.role === 'user' ? <p className="whitespace-pre-wrap">{m.content}</p> : m.content ? <Rich text={m.content} /> : !m.notice && <span className="inline-flex gap-1 text-muted" aria-label="Thinking"><span className="animate-pulse">●</span><span className="animate-pulse [animation-delay:150ms]">●</span><span className="animate-pulse [animation-delay:300ms]">●</span></span>}
            {m.notice && <p className={cn('mt-1 text-xs', m.error ? 'text-danger' : 'text-muted')}>{m.notice}</p>}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form className="flex items-end gap-2 border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); ask(input) }}>
        <Textarea rows={1} value={input} maxLength={4000} disabled={!enabled} placeholder={enabled ? 'Ask your coach…' : 'AI coach unavailable'} aria-label="Message"
          onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input) } }} className="max-h-32 min-h-10 resize-none" />
        {busy
          ? <Button type="button" size="icon" variant="secondary" aria-label="Stop" onClick={() => abortRef.current?.abort()}><Square /></Button>
          : <Button type="submit" size="icon" aria-label="Send" disabled={!enabled || !input.trim()}><Send /></Button>}
      </form>
    </Card>
  )
}
