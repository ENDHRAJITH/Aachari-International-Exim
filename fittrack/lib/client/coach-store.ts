'use client'
import { create } from 'zustand'

export type CoachMsg = { role: 'user' | 'assistant'; content: string; notice?: string; error?: boolean }

/** In-memory only: survives navigation within the app, cleared on reload (health data isn't written to disk). */
export const useCoachStore = create<{ messages: CoachMsg[]; set: (fn: (m: CoachMsg[]) => CoachMsg[]) => void }>((set) => ({
  messages: [],
  set: (fn) => set((s) => ({ messages: fn(s.messages) })),
}))
