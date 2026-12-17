import { supabase, supabaseAdmin } from '@/lib/supabase'
import { sendEnquiryEmail } from '@/lib/resend'
import { enquiryLimiter } from '@/lib/ratelimit'
import { getIP } from '@/lib/getIP'
import { serverError } from '@/lib/apiError'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const optionalText = (max: number) =>
  z.string().trim().max(max).nullish().transform((v) => (v ? v : null))

const EnquirySchema = z.object({
  product_id: z.union([z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), z.literal('')]).nullish().transform((v) => v || null),
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: z.string().trim().email('Invalid email address').max(200),
  phone: optionalText(40),
  country: optionalText(80),
  city: optionalText(120),
  message: z.string().trim().min(1, 'Message is required').max(5000),
})

export async function POST(request: NextRequest) {
  try {
    // 5 enquiries / hour / IP. If Redis is unavailable, don't lose real leads.
    const ip = getIP(request)
    try {
      const { success } = await enquiryLimiter.limit(ip)
      if (!success) {
        return NextResponse.json(
          { success: false, error: 'Too many enquiries. Please try again after 1 hour.' },
          { status: 429 }
        )
      }
    } catch (e) {
      console.error('enquiry rate limiter unavailable:', e)
    }

    const parsed = EnquirySchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid enquiry' },
        { status: 400 }
      )
    }
    const e = parsed.data

    let productName = 'General Enquiry'
    if (e.product_id) {
      const { data: product } = await supabase
        .from('products')
        .select('name')
        .eq('id', e.product_id)
        .maybeSingle()
      if (product?.name) productName = product.name
    }

    // Service role is needed because anon has no SELECT on enquiries (PII).
    const { data, error } = await supabaseAdmin
      .from('enquiries')
      .insert({ ...e, status: 'new' })
      .select('id')
      .single()

    if (error) return serverError(error)

    const mail = await sendEnquiryEmail({
      name: e.name,
      email: e.email,
      phone: e.phone ?? '',
      country: e.country ?? '',
      city: e.city ?? '',
      message: e.message,
      productName,
    })
    if (!mail.success) console.error('enquiry email failed:', mail.error)

    return NextResponse.json(
      { success: true, message: 'Enquiry submitted successfully', data: { id: data.id } },
      { status: 201 }
    )
  } catch (error) {
    return serverError(error)
  }
}
