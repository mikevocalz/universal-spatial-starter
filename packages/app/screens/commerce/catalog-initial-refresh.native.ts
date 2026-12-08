// Native screens never get a seeded HTML response. Native reads should start
// on mount, without shipping a browser idle scheduler in the app.
function readCatalog(_request: object, load: () => void): undefined {
  load();
  return undefined;
}

export function useCatalogInitialRefresh(_initial: object | undefined) {
  return readCatalog;
}
