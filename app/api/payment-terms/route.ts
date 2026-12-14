import { serverError } from '@/lib/apiError'
import { supabase } from '@/lib/supabase'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('payment_terms')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })

    if (error) return serverError(error)
    return NextResponse.json({ success: true, data })
  } catch {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}