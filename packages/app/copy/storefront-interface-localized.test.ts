import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogCopyFor, homeCopyFor, loadFailedCopyFor, showroomCopyFor } from './storefront-interface-localized.ts';
import { catalogCopy as catalogInterface } from './catalog.ts';
import { homeRuntimeCopy as homeInterface } from '../storefront/copy/home-runtime.ts';
import { websiteSearchCopyFor } from './website-search-localized.ts';
import { resolveWebLanguage } from './web-language.ts';

test('shop and search controls translate the selected language without changing query text', () => {
  const language = resolveWebLanguage('es', ['en-US']);
  const copy = catalogCopyFor(language);
  assert.equal(copy.shopTitle, 'Tienda');
  assert.equal(copy.searchLabel, 'Buscar muebles');
  assert.equal(copy.sortNameAsc, 'Nombre A–Z');
  assert.equal(copy.filterTitle, 'Filtrar muebles');
  assert.equal(copy.clearFilters, 'Borrar búsqueda y filtros');
  assert.equal(copy.searchResultsFor('Arc Sofa'), 'Resultados para «Arc Sofa»');
  assert.equal(copy.resultCount(1), '1 artículo encontrado');
  assert.equal(copy.resultCount(4), '4 artículos');
  assert.deepEqual(Object.keys(copy).sort(), Object.keys(catalogInterface).sort());
  assert.equal(catalogCopyFor('en'), catalogInterface);
});

test('search suggestions translate visible labels without breaking their catalog queries', () => {
  const english = websiteSearchCopyFor('en');
  const spanish = websiteSearchCopyFor('es');
  assert.equal(spanish.searchAtelier, 'Buscar en Atelier');
  assert.equal(spanish.clearSearch, 'Borrar búsqueda');
  assert.equal(spanish.closeSearch, 'Cerrar búsqueda');
  assert.equal(spanish.suggestions[0]?.label, 'Sillón');
  assert.deepEqual(spanish.suggestions.map(({ query }) => query), english.suggestions.map(({ query }) => query));
});

test('Home and Showroom translate storefront UI while preserving authored names', () => {
  const language = resolveWebLanguage(null, ['es-MX']);
  assert.equal(homeCopyFor(language).bookHeading, 'El muestrario, página a página');
  assert.equal(homeCopyFor(language).offeredOn(1), 'Disponible en 1 pieza');
  assert.equal(homeCopyFor(language).previousSeedHeroAction, homeInterface.previousSeedHeroAction);
  assert.equal(showroomCopyFor(language).roomLink('Walnut Room'), 'Abrir Walnut Room');
  assert.equal(showroomCopyFor(language).pieceCount(2), '2 piezas');
  assert.equal(loadFailedCopyFor(language).retry, 'Volver a intentar');
});
