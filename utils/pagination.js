export const parsePagination = (query = {}, defaultSort = '-createdAt') => {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);

  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;
  const limit = Number.isNaN(rawLimit) || rawLimit < 1 ? 20 : Math.min(rawLimit, 100);
  const skip = (page - 1) * limit;
  const sort = typeof query.sort === 'string' && query.sort.trim()
    ? query.sort.trim()
    : defaultSort;

  return { page, limit, skip, sort };
};

export const buildPaginatedResult = (items, total, page, limit) => ({
  items,
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});
