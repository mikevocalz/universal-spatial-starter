import { catalogCopy } from './catalog.ts';
import { showroomCopy } from './showroom.ts';
import { homeRuntimeCopy } from '../storefront/copy/home-runtime.ts';
import { contentCopy } from '../content/copy.ts';

type CopyShape<T> = T extends (...args: infer A) => string ? (...args: A) => string :
  T extends string ? string : { readonly [K in keyof T]: CopyShape<T[K]> };

export const catalogInterface = {
  ...catalogCopy,
  shopTitle: 'Shop',
  search: 'Search',
  results: 'Search results',
  resultsFor: (query: string) => 'Results for “' + query + '”',
  searchResultsFor: (query: string) => 'Search results for “' + query + '”',
  byCategory: 'Browse by category',
  explore: 'Pieces to explore',
  tools: 'Catalog tools',
  filters: 'Filters',
  filtersActive: 'Filters, one active',
  resetFilters: 'Clear filters',
  resultSingular: 'result',
  resultPlural: 'results',
  gridView: 'Grid view',
  gridLarge: 'Large grid',
  gridCompact: 'Compact grid',
  filterTitle: 'Filter furniture',
  closeFilters: 'Close filters',
  showResults: 'Show results',
  category: 'Category',
  loadingCategories: 'Loading categories…',
  noCategories: 'No categories available.',
  reloadCategories: 'Reload categories',
} as const;

export const homeInterface = {
  ...homeRuntimeCopy,
  offeredOn: (count: number) => count === 1 ? 'Made up in 1 piece' : count + ' pieces',
} as const;

export const loadFailedInterface = {
  loadFailedHeading: contentCopy.loadFailedHeading,
  loadFailedBody: contentCopy.loadFailedBody,
  retry: contentCopy.retry,
};

export type CatalogInterface = CopyShape<typeof catalogInterface>;
export type HomeInterface = CopyShape<typeof homeInterface>;
export type ShowroomInterface = CopyShape<typeof showroomCopy>;
export type LoadFailedInterface = CopyShape<typeof loadFailedInterface>;
