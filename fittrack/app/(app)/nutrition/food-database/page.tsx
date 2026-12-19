import type { Metadata } from 'next'
import { getOnboardedContext } from '@/lib/data/context'
import type { FoodItem } from '@/lib/types'
import { PageHeader } from '@/components/ui/page-header'
import { FoodDatabase } from '@/components/nutrition/food-database'

export const metadata: Metadata = { title: 'Food database' }

export default async function FoodDatabasePage() {
  const { supabase, user } = await getOnboardedContext()
  const { data, error } = await supabase.from('food_items').select('*').order('name')
  if (error) throw new Error(error.message)
  return (
    <div>
      <PageHeader title="Food database" description="Every value shows its source. Shared items are reference estimates — create your own copy to correct them for your recipe or brand." />
      <FoodDatabase foods={(data ?? []) as FoodItem[]} userId={user.id} />
    </div>
  )
}
