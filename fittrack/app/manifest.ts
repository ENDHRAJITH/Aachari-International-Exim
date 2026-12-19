import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'FitTrack AI — Gym & Nutrition Coach',
    short_name: 'FitTrack',
    description: 'Workout planner, live gym tracker, nutrition, sleep, habits and body progress in one place.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#090B10',
    theme_color: '#090B10',
    categories: ['health', 'fitness', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
    shortcuts: [
      { name: "Today's workout", url: '/workouts/today', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Log food', url: '/nutrition?add=1', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Water', url: '/water', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
}
