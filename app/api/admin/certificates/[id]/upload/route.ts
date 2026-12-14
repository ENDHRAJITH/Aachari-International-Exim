import { supabaseAdmin } from '@/lib/supabase'
import cloudinary from '@/lib/cloudinary'
import { NextRequest, NextResponse } from 'next/server'
import { isUuid, readUpload } from '@/lib/upload'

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
    const upload = await readUpload(formData.get('file'), ['image', 'pdf'], 10 * 1024 * 1024)
    if (!upload.ok) {
      return NextResponse.json({ success: false, error: upload.error }, { status: 400 })
    }
    // Trust the file's real content, not the client-sent "type" field.
    const type = upload.kind
    const buffer = upload.buffer

    const uploadResult = await new Promise<any>((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          folder: `aachari/certificates/${id}`,
          resource_type: type === 'pdf' ? 'raw' : 'image'
        },
        (error, result) => {
          if (error) reject(error)
          else resolve(result)
        }
      ).end(buffer)
    })

    // image or pdf — correct column update pannurom
    const updateData = type === 'pdf'
      ? { pdf_url: uploadResult.secure_url }
      : { image_url: uploadResult.secure_url }

    const { data, error } = await supabaseAdmin
      .from('certificates')
      .update(updateData)
      .eq('id', id)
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
      message: `${type === 'pdf' ? 'PDF' : 'Image'} uploaded successfully`,
      data
    })

  } catch (error: unknown) {
    console.error('certificate upload error:', error)
    return NextResponse.json(
      { success: false, error: 'Upload failed' },
      { status: 500 }
    )
  }
}