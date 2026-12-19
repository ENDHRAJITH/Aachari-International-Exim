import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { createClient, getUser } from '@/lib/supabase/server'
import { getTimeZone, normalizeGoal, normalizeProfile } from '@/lib/data/context'
import { isoDateInTz } from '@/lib/dates'
import { buildCoachContext, COACH_SYSTEM, coachModel, isCoachConfigured } from '@/lib/server/coach'
import type { Profile, UserGoal } from '@/lib/types'

export const runtime = 'nodejs'
export const maxDuration = 120

const bodySchema = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(4000) })).min(1).max(30),
}).refine((b) => b.messages[b.messages.length - 1].role === 'user', 'Last message must be from the user')

// Light per-instance throttle so a stuck client can't run up the bill.
const hits = new Map<string, number[]>()
function throttled(userId: string) {
  const now = Date.now()
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < 60 * 60 * 1000)
  recent.push(now)
  hits.set(userId, recent)
  return recent.length > 40
}

const json = (status: number, body: unknown) => Response.json(body, { status })

export async function POST(req: Request) {
  const user = await getUser()
  if (!user) return json(401, { error: 'Please sign in again.' })
  if (!isCoachConfigured()) return json(503, { error: 'The AI coach is not configured on this server.', fallback: true })

  let body: z.infer<typeof bodySchema>
  try {
    const parsed = bodySchema.safeParse(await req.json())
    if (!parsed.success) return json(400, { error: parsed.error.issues[0]?.message ?? 'Invalid request' })
    body = parsed.data
  } catch {
    return json(400, { error: 'Invalid request' })
  }
  if (throttled(user.id)) return json(429, { error: 'You have sent a lot of messages this hour. Please try again later.' })

  const supabase = await createClient()
  const [{ data: profileRow }, { data: goalRow }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('user_goals').select('*').eq('user_id', user.id).eq('is_active', true).maybeSingle(),
  ])
  if (!profileRow?.onboarded) return json(400, { error: 'Finish onboarding first.' })
  const profile = normalizeProfile(profileRow as Profile)
  const goal = goalRow ? normalizeGoal(goalRow as UserGoal) : null
  const today = isoDateInTz(new Date(), await getTimeZone())

  let context: string
  try {
    const { data } = await buildCoachContext(supabase, user.id, profile, goal, today)
    context = JSON.stringify(data)
  } catch {
    return json(500, { error: 'Could not load your data for the coach.', fallback: true })
  }

  // The user's data goes in the first user turn so the system prompt stays stable (and cacheable).
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = body.messages.map((m, i) => ({
    role: m.role,
    content: i === 0 ? `<user_data>\n${context}\n</user_data>\n\n${m.content}` : m.content,
  }))

  const client = new Anthropic() // reads ANTHROPIC_API_KEY from the server environment
  const encoder = new TextEncoder()
  const send = (ctrl: ReadableStreamDefaultController, obj: unknown) => ctrl.enqueue(encoder.encode(JSON.stringify(obj) + '\n'))

  const stream = new ReadableStream({
    async start(ctrl) {
      try {
        const s = client.beta.messages.stream({
          model: coachModel(),
          max_tokens: 4096,
          thinking: { type: 'adaptive' },
          output_config: { effort: 'medium' },
          // Server-side fallback: if the model declines, the API retries on a default fallback model.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          system: COACH_SYSTEM,
          messages,
        }, { signal: req.signal })
        for await (const ev of s) {
          if (ev.type === 'content_block_start' && ev.content_block.type === 'fallback') send(ctrl, { t: 'reset' })
          else if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') send(ctrl, { t: 'text', v: ev.delta.text })
        }
        const final = await s.finalMessage()
        if (final.stop_reason === 'refusal') send(ctrl, { t: 'notice', v: "I can't help with that one. Try rephrasing, or ask about your training, nutrition, sleep or recovery." })
        else if (final.stop_reason === 'max_tokens') send(ctrl, { t: 'notice', v: '(Reply was cut short — ask me to continue.)' })
        send(ctrl, { t: 'done' })
      } catch (e) {
        const msg = e instanceof Anthropic.APIError
          ? e.status === 429 || e.status === 529 ? 'The coach is busy right now. Please try again in a minute.' : 'The coach is unavailable right now.'
          : 'The coach is unavailable right now.'
        if (!req.signal.aborted) console.error('[coach]', e instanceof Error ? e.message : e)
        send(ctrl, { t: 'error', v: msg })
      } finally {
        ctrl.close()
      }
    },
  })
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } })
}
