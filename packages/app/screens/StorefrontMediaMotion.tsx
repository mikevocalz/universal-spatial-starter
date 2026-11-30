import { View } from '@acme/ui/tw';
import type { StorefrontMediaMotionProps } from './StorefrontMediaMotion.types';

/** Web enhancement only; native can render the same media in its normal layout. */
export function StorefrontMediaMotion({ children, className }: StorefrontMediaMotionProps) {
  return <View className={className}>{children}</View>;
}
