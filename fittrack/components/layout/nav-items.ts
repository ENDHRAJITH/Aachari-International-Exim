import {
  Activity, BarChart3, Bot, CalendarDays, Droplets, Dumbbell, History, LayoutDashboard, ListChecks, Moon,
  Play, Salad, Settings, TrendingUp, User, BookOpen, Database,
} from 'lucide-react'

export const NAV_SECTIONS = [
  {
    label: 'Train',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/workouts/today', label: "Today's workout", icon: Play },
      { href: '/workouts', label: 'Weekly planner', icon: CalendarDays, exact: true },
      { href: '/workouts/history', label: 'Workout history', icon: History },
      { href: '/exercises', label: 'Exercise library', icon: BookOpen },
    ],
  },
  {
    label: 'Track',
    items: [
      { href: '/nutrition', label: 'Nutrition', icon: Salad, exact: true },
      { href: '/nutrition/food-database', label: 'Food database', icon: Database },
      { href: '/water', label: 'Water', icon: Droplets },
      { href: '/sleep', label: 'Sleep', icon: Moon },
      { href: '/progress', label: 'Body progress', icon: TrendingUp },
      { href: '/habits', label: 'Habits', icon: ListChecks },
    ],
  },
  {
    label: 'Insights',
    items: [
      { href: '/analytics', label: 'Weekly analytics', icon: BarChart3 },
      { href: '/ai-coach', label: 'AI coach', icon: Bot },
    ],
  },
  {
    label: 'Account',
    items: [
      { href: '/profile', label: 'Profile & targets', icon: User },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
] as const

export const MOBILE_TABS = [
  { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { href: '/workouts/today', label: 'Workout', icon: Dumbbell },
  { href: '/nutrition', label: 'Food', icon: Salad },
  { href: '/progress', label: 'Progress', icon: Activity },
] as const

export function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact || href === '/dashboard') return pathname === href
  if (href === '/workouts/today') return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}
