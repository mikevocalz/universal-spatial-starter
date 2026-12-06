// Reads published content over Payload's REST API, on web and in the app.
// The web routes are prerendered (ensureStatic = 'navigation' in
// apps/web/app/layout.tsx), so the browser reads the content after load,
// the same request the app makes, and a publish shows on the next refresh.
import { pageView, productView, type PageView, type ProductView, type Surface } from './model.ts';

/** A read's outcome. "missing" (nothing published) and "error" (could not check) are different screens. */
export type Load<T> = { readonly state: 'loading' } | { readonly state: 'ready'; readonly value: T } | { readonly state: 'missing' } | { readonly state: 'error' };

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/** Two levels populate bento photographs, rail products and a product's 3D model. */
const QUERY = 'depth=2&limit=1&draft=false';

async function first(origin: string, path: string, fetcher: Fetch): Promise<Load<Record<string, unknown>>> {
  try {
    const response = await fetcher(`${origin.replace(/\/$/, '')}/payload-api/${path}&${QUERY}`, { headers: { accept: 'application/json' } });
    if (!response.ok) return { state: 'error' };
    const body = (await response.json()) as { docs?: unknown };
    const doc = Array.isArray(body.docs) ? body.docs[0] : undefined;
    return typeof doc === 'object' && doc !== null ? { state: 'ready', value: doc as Record<string, unknown> } : { state: 'missing' };
  } catch {
    return { state: 'error' };
  }
}

/** The page a surface shows at `slug`. A page published for the other surface only reads as missing. */
export function pageLoad(doc: Load<Record<string, unknown>>, surface: Surface): Load<PageView> {
  if (doc.state !== 'ready') return doc;
  const view = pageView(doc.value, surface);
  return view ? { state: 'ready', value: view } : { state: 'missing' };
}

export function productLoad(doc: Load<Record<string, unknown>>, surface: Surface): Load<ProductView> {
  if (doc.state !== 'ready') return doc;
  const view = productView(doc.value, surface);
  return view ? { state: 'ready', value: view } : { state: 'missing' };
}

export function fetchPageDocument(origin: string, slug: string, fetcher: Fetch = fetch) {
  return first(origin, `pages?where[slug][equals]=${encodeURIComponent(slug)}`, fetcher);
}

export async function fetchPage(origin: string, slug: string, surface: Surface, fetcher: Fetch = fetch): Promise<Load<PageView>> {
  return pageLoad(await fetchPageDocument(origin, slug, fetcher), surface);
}

export function fetchProductDocument(origin: string, handle: string, fetcher: Fetch = fetch) {
  return first(origin, `products?where[handle][equals]=${encodeURIComponent(handle)}`, fetcher);
}

export async function fetchProduct(origin: string, handle: string, surface: Surface, fetcher: Fetch = fetch): Promise<Load<ProductView>> {
  return productLoad(await fetchProductDocument(origin, handle, fetcher), surface);
}
