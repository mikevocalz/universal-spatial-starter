import type { WebLanguage } from './web-language.ts';

// The live catalog indexes its authored product copy. Suggestion clicks keep
// their existing search term while the label follows the interface language.
const suggestions = [
  ['Lounge chair', 'Sillón'],
  ['Dining table', 'Mesa de comedor'],
  ['Sofa', 'Sofá'],
  ['Pendant', 'Lámpara colgante'],
  ['Bookcase', 'Estantería'],
  ['Outdoor', 'Exterior'],
] as const;

const english = {
  submitSearch: 'Submit search',
  searchFurniture: 'Search furniture',
  startTyping: 'Start typing to search',
  clearSearch: 'Clear search',
  closeSearch: 'Close search',
  suggestedSearches: 'Suggested searches',
  productSuggestions: 'Product suggestions',
  viewAllResults: 'View all results',
  searching: 'Searching…',
  suggestionsFailed: 'Suggestions could not load.',
  noMatches: 'No matching furniture. Try a product name or a shorter phrase.',
  loadingMatches: 'Loading matches…',
  searchAtelier: 'Search Atelier',
  loadingResults: 'Loading results…',
};

const spanish = {
  submitSearch: 'Buscar',
  searchFurniture: 'Buscar muebles',
  startTyping: 'Empieza a escribir para buscar',
  clearSearch: 'Borrar búsqueda',
  closeSearch: 'Cerrar búsqueda',
  suggestedSearches: 'Búsquedas sugeridas',
  productSuggestions: 'Productos sugeridos',
  viewAllResults: 'Ver todos los resultados',
  searching: 'Buscando…',
  suggestionsFailed: 'No se pudieron cargar las sugerencias.',
  noMatches: 'No hay muebles que coincidan. Prueba con el nombre de un producto o una frase más corta.',
  loadingMatches: 'Cargando coincidencias…',
  searchAtelier: 'Buscar en Atelier',
  loadingResults: 'Cargando resultados…',
} satisfies Record<keyof typeof english, string>;

const localized = {
  en: { ...english, suggestions: suggestions.map(([query]) => ({ query, label: query })) },
  es: { ...spanish, suggestions: suggestions.map(([query, label]) => ({ query, label })) },
};

export function websiteSearchCopyFor(language: WebLanguage) {
  return localized[language];
}
