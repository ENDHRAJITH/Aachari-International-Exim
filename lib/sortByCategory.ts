/**
 * Orders products so each category's products sit together, in the order the
 * categories are arranged in admin (category sort_order). Within a category
 * the products keep their incoming order (product sort_order). Products with
 * no category, or a category that is not in the list, go last.
 */
export function sortByCategory<P>(
  products: P[],
  categories: { id: string }[],
  categoryIdOf: (p: P) => string | null | undefined,
): P[] {
  const rank = new Map(categories.map((c, i) => [c.id, i]))
  const last = categories.length
  return products
    .map((p, i) => ({ p, i, r: rank.get(categoryIdOf(p) ?? '') ?? last }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map(({ p }) => p)
}
