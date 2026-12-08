import type { ReactNode } from 'react';
import { View } from '@acme/ui/tw';

export function XrLinkFrame({ children }: { children: ReactNode }) {
  return <View className="absolute right-3 top-3 z-10">{children}</View>;
}
