import type { ReactNode } from 'react';
import { View } from '@acme/ui/tw';

export function HomeEditorialMotion({ children, className }: { children: ReactNode; className: string }) {
  return <View className={className}>{children}</View>;
}

export function HomeMaterialMotion({ children }: { children: ReactNode; selection: string | null }) {
  return children;
}
