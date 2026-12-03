/**
 * Normalizes Vietnamese text (diacritics + đ/Đ + whitespace) to lowercase ASCII-searchable form.
 * Mirrors PostgreSQL public.normalize_vi_search(text) identically.
 */
export function normalizeVietnameseText(input: string): string {
  return input
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function matchesVietnameseQuery(target: string, query: string): boolean {
  const normalizedQuery = normalizeVietnameseText(query);
  if (!normalizedQuery) {
    return true;
  }
  const normalizedTarget = normalizeVietnameseText(target);
  return normalizedTarget.includes(normalizedQuery);
}
