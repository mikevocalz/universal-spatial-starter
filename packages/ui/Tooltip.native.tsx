'use client';
import { Text, View } from './tw';
import type { TooltipProps } from './Tooltip.types';

/** Other native hosts retain visible help without browser assumptions. */
export function Tooltip({ label, children }: TooltipProps) {
  return <View className="gap-1">{children}<Text className="text-xs text-text-muted">{label}</Text></View>;
}
