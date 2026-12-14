/** JSON for <script type="application/ld+json">. JSON.stringify does not escape
 *  "<", so a DB value containing "</script>" could break out and run as HTML. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(new RegExp(' ', 'g'), '\\u2028')
    .replace(new RegExp(' ', 'g'), '\\u2029')
}
