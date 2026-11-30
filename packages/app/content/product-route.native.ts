import { usePathname } from 'expo-router';
import { handleFromPath } from './product-route';

/** The product handle when the current screen is `/products/<handle>`, else null. Native: expo-router's pathname. */
export function useProductRouteHandle(): string | null {
  return handleFromPath(usePathname());
}
