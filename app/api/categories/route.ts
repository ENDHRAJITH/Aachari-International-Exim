import { supabase } from '@/lib/supabase'
import { ApiResponse, Category } from '@/types'
import { NextResponse } from 'next/server'

export const revalidate = 300

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })

    if (error) {
      console.error(error)
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Something went wrong'
      }, { status: 500 })
    }

    return NextResponse.json<ApiResponse<Category[]>>({
      success: true,
      data
    })

  } catch (error) {
    return NextResponse.json<ApiResponse<null>>({
      success: false,
      error: 'Internal server error'
    }, { status: 500 })
  }
}