// Row ids are used in Cloudinary folder paths, so only allow safe characters.
// (Accepts UUIDs and numeric/slug-style ids — no "/", "..", spaces, etc.)
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/
export const isSafeId = (v: unknown): v is string => typeof v === 'string' && SAFE_ID_RE.test(v)
/** @deprecated name kept for existing imports — checks for a safe id, not strictly a UUID */
export const isUuid = isSafeId

export type UploadKind = 'image' | 'pdf'

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'])

function sniff(b: Uint8Array): UploadKind | 'unknown' {
  const s = (i: number, str: string) => [...str].every((c, k) => b[i + k] === c.charCodeAt(0))
  if (s(0, '%PDF-')) return 'pdf'
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image' // JPEG
  if (b[0] === 0x89 && s(1, 'PNG')) return 'image'
  if (s(0, 'GIF8')) return 'image'
  if (s(0, 'RIFF') && s(8, 'WEBP')) return 'image'
  if (s(4, 'ftyp') && (s(8, 'avif') || s(8, 'avis'))) return 'image'
  return 'unknown'
}

/** Checks an uploaded form value is a real file of an allowed kind and size.
 *  Returns the bytes on success, or an error message. Checks magic bytes, not
 *  just the (client-controlled) MIME type. */
export async function readUpload(
  value: FormDataEntryValue | null,
  allowed: UploadKind[],
  maxBytes: number
): Promise<{ ok: true; buffer: Buffer; kind: UploadKind } | { ok: false; error: string }> {
  if (!(value instanceof File) || value.size === 0) return { ok: false, error: 'No file provided' }
  if (value.size > maxBytes) {
    return { ok: false, error: `${value.name} must be under ${Math.round(maxBytes / 1024 / 1024)}MB` }
  }
  const declared: UploadKind | null =
    value.type === 'application/pdf' ? 'pdf' : IMAGE_TYPES.has(value.type) ? 'image' : null
  const buffer = Buffer.from(await value.arrayBuffer())
  const kind = sniff(buffer.subarray(0, 16))
  if (kind === 'unknown' || !allowed.includes(kind) || (declared && declared !== kind)) {
    return { ok: false, error: `${value.name}: only ${allowed.join(' / ')} files are allowed` }
  }
  return { ok: true, buffer, kind }
}
