import { NextResponse } from 'next/server'

/** Log the real error on the server, return a generic message to the client
 *  (DB/table/constraint details must not leak to public visitors). */
export function serverError(error: unknown, status = 500) {
  console.error(error)
  return NextResponse.json({ success: false, error: 'Something went wrong' }, { status })
}
