import { usePathname } from 'solito/navigation';
import { handleFromPath } from './product-path';

/** The product handle when the current page is `/products/<handle>`, else null. Web: Next's pathname through solito. */
export function useProductRouteHandle(): string | null {
  return handleFromPath(usePathname() ?? '');
}
