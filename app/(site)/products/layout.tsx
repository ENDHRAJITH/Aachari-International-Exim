// Metadata lives in page.tsx: a `title` here would stop the root title.template
// (" | Aachari International Exim") from reaching product and category pages.
export default function ProductsLayout({
  children
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
