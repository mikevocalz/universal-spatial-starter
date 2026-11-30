import { usePathname } from 'solito/navigation';

/** The product handle when the current page is `/products/<handle>`, else null. Web: Next's pathname through solito. */
export function useProductRouteHandle(): string | null {
  return handleFromPath(usePathname() ?? '');
}

export function handleFromPath(path: string): string | null {
  const match = /^\/products\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(path);
  return match ? match[1]! : null;
}
