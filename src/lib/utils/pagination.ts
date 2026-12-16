/** Paginate a filtered list, keeping the last available page if the list shrinks. */
export function paginateItems<T>(items: readonly T[], requestedPage: number, pageSize: number) {
  const total = items.length;
  const page = Math.max(1, Math.min(requestedPage, Math.ceil(total / pageSize)));
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), page, pageSize, total };
}
