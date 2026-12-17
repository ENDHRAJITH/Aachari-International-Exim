import { supabaseAdmin } from '@/lib/supabase'
import cloudinary from '@/lib/cloudinary'
import { NextRequest, NextResponse } from 'next/server'
import { isUuid, readUpload } from '@/lib/upload'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const { data, error } = await supabaseAdmin
      .from('product_images')
      .select('*')
      .eq('product_id', id)
      .order('sort_order', { ascending: true })

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true, data })

  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    if (!isUuid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid id' }, { status: 400 })
    }
    const formData = await request.formData()
    const isPrimary = formData.get('is_primary') === 'true'
    const altText = String(formData.get('alt_text') ?? '').slice(0, 200)

    const upload = await readUpload(formData.get('image'), ['image'], 5 * 1024 * 1024)
    if (!upload.ok) {
      return NextResponse.json({ success: false, error: upload.error }, { status: 400 })
    }
    const buffer = upload.buffer

    // Cloudinary upload
    const uploadResult = await new Promise<any>((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          folder: `aachari/products/${id}`,
          transformation: [
            { width: 1200, height: 1200, crop: 'limit' },
            { quality: 'auto', fetch_format: 'auto' }
          ]
        },
        (error, result) => {
          if (error) reject(error)
          else resolve(result)
        }
      ).end(buffer)
    })

    // If new image is primary — unset old primary
    if (isPrimary) {
      await supabaseAdmin
        .from('product_images')
        .update({ is_primary: false })
        .eq('product_id', id)
    }

    // Sort order — count existing images
    const { data: existingImages } = await supabaseAdmin
      .from('product_images')
      .select('id')
      .eq('product_id', id)

    const sortOrder = existingImages?.length || 0

    // Save URL to DB
    const { data, error } = await supabaseAdmin
      .from('product_images')
      .insert({
        product_id: id,
        image_url: uploadResult.secure_url,
        alt_text: altText,
        is_primary: isPrimary,
        sort_order: sortOrder
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Image uploaded successfully',
      data
    }, { status: 201 })

  } 
catch (error: unknown) {
    console.error('Image upload error:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    )
  }
}