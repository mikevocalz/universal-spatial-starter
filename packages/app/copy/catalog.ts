/**
 * Shop and Search list copy: the search field, filters, sort and the list's
 * states. Copy deck: docs/design/COPY.md, "Shop and Search".
 */

export const catalogCopy = {
  searchLabel: 'Search furniture',
  categoryLabel: 'Filter by category',
  allCategories: 'All furniture',
  allCategoriesCompact: 'All',
  sortLabel: 'Sort by',
  sortRelevance: 'Relevance',
  sortNewest: 'Newest',
  sortNameAsc: 'Name A–Z',
  sortNameDesc: 'Name Z–A',
  minimumQuery: 'Enter at least two characters to search.',
  basicSearch: 'Basic search is available.',
  resultCount: (count: number) => count === 1 ? '1 item found' : `${count} items shown`,
  loading: 'Loading furniture',
  noMatchHeading: 'Nothing matches that search',
  noMatchBody: 'Try another word, or clear the category to see the whole catalog.',
  clearFilters: 'Clear search and filters',
  emptyHeading: 'The catalog is empty for now',
  emptyBody: 'No furniture is on sale yet. The showroom has the pieces we are making.',
  emptyAction: 'Visit the showroom',
  failed: 'The furniture did not load. Check your connection and try again.',
  retry: 'Try again',
  more: 'Show more furniture',
  searchTitle: 'Find furniture',
  listLabel: 'Furniture',
  noPhoto: 'No photograph yet',
  fromPrefix: 'From',
  materials: (names: readonly string[]) => `Comes in ${names.join(', ')}`,
  moreMaterials: (count: number) => `+${count}`,
} as const;
