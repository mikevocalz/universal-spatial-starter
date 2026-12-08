import type { ReactNode } from 'react';
import { View } from '@acme/ui/html/elements';
import { enterFromXrLink } from '@acme/spatial/xr-browser-access';

export function XrLinkFrame({ children }: { children: ReactNode }) {
  return <View className="absolute right-3 top-3 z-10" onClickCapture={event => {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) enterFromXrLink();
  }}>{children}</View>;
}
