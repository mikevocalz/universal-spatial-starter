export const catalogKeys = {
  search: (query: string, categoryId: string, order: string, offset: number) =>
    ['public-catalog', query, categoryId, order, offset] as const,
};
