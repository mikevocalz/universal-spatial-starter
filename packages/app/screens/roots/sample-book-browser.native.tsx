import type { ReactNode } from 'react';
import { View } from '@acme/ui/tw';
import type { Material, MaterialId } from '../../storefront/materials';
import type { HomeStore } from './SampleBook';

// Native has no browser history or scroll intersection observer. Its plates
// were always mounted; keep the same container without the web-only effects.
export function useUrlMaterial(_store: HomeStore, _materials: readonly Material[]) { return undefined; }
export function writeUrl(_material: MaterialId | null) { return undefined; }
export function useCentredRow(_onRow: (id: MaterialId) => void) { return undefined; }
export function LazyBookPlate({ children }: { children: ReactNode }) {
  return <View className="w-full max-w-sm lg:hidden">{children}</View>;
}
