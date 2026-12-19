'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Per-session layout of the live workout (which exercises, order, skips) kept on the device so a
 * refresh or app switch mid-workout doesn't lose additions/replacements. Logged sets themselves are
 * saved to Supabase as soon as they are completed.
 */
export interface LayoutExercise {
  exerciseId: string
  targetSets: number
  repMin: number
  repMax: number
  rest: number
  perSide: boolean
  note: string | null
  skipped?: boolean
}

interface Layout { exercises: LayoutExercise[]; current: number }

interface WorkoutStore {
  layouts: Record<string, Layout>
  setLayout: (sessionId: string, layout: Layout) => void
  clear: (sessionId: string) => void
  rest: { endsAt: number | null; pausedRemaining: number | null; total: number }
  startRest: (seconds: number) => void
  pauseRest: () => void
  resumeRest: () => void
  addRest: (seconds: number) => void
  stopRest: () => void
}

export const useWorkoutStore = create<WorkoutStore>()(
  persist(
    (set, get) => ({
      layouts: {},
      setLayout: (id, layout) => set((s) => ({ layouts: { ...s.layouts, [id]: layout } })),
      clear: (id) => set((s) => {
        const next = { ...s.layouts }
        delete next[id]
        return { layouts: next, rest: { endsAt: null, pausedRemaining: null, total: 0 } }
      }),
      rest: { endsAt: null, pausedRemaining: null, total: 0 },
      startRest: (seconds) => set({ rest: { endsAt: Date.now() + seconds * 1000, pausedRemaining: null, total: seconds } }),
      pauseRest: () => {
        const r = get().rest
        if (!r.endsAt) return
        set({ rest: { ...r, endsAt: null, pausedRemaining: Math.max(0, r.endsAt - Date.now()) } })
      },
      resumeRest: () => {
        const r = get().rest
        if (r.pausedRemaining === null) return
        set({ rest: { ...r, endsAt: Date.now() + r.pausedRemaining, pausedRemaining: null } })
      },
      addRest: (seconds) => {
        const r = get().rest
        if (r.endsAt) set({ rest: { ...r, endsAt: r.endsAt + seconds * 1000, total: r.total + seconds } })
        else if (r.pausedRemaining !== null) set({ rest: { ...r, pausedRemaining: r.pausedRemaining + seconds * 1000, total: r.total + seconds } })
      },
      stopRest: () => set({ rest: { endsAt: null, pausedRemaining: null, total: 0 } }),
    }),
    { name: 'fittrack-workout' },
  ),
)
