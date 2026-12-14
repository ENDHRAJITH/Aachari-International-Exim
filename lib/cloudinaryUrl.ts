/** Ask Cloudinary for a resized, auto-format (WebP/AVIF) version of an image
 *  instead of the full-size original. Non-Cloudinary URLs are returned as-is. */
export function cldResize(url: string | null | undefined, width: number): string {
  if (!url) return ''
  const marker = '/image/upload/'
  const i = url.indexOf(marker)
  if (!url.includes('res.cloudinary.com') || i === -1) return url
  const rest = url.slice(i + marker.length)
  // Already has a transformation segment (e.g. "w_400,..."): leave it alone.
  if (/^[a-z]{1,3}_[^/]+\//.test(rest) && !/^v\d+\//.test(rest)) return url
  return `${url.slice(0, i + marker.length)}f_auto,q_auto,c_limit,w_${width}/${rest}`
}
