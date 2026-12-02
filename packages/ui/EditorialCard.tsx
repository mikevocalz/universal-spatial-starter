'use client';

import type { ReactNode } from 'react';
import { View } from './tw';

export interface EditorialCardProps {
  /** Runs flush to the card's left edge; the card clips it, so pass a picture with `rounded={false}`. */
  media: ReactNode;
  children: ReactNode;
  /** Media radius (`rounded-media`, 10px) on the card, which clips the media. Default true. */
  rounded?: boolean;
}

/** Story recipe: media stays physically left (60%), text right (40%), even on a cover. */
export function EditorialCard({ media, children, rounded = true }: EditorialCardProps) {
  return (
    <View className={`w-full overflow-hidden border border-ink-700 bg-ink-900 ${rounded ? 'rounded-media' : ''}`} style={{ flexDirection: 'row', direction: 'ltr' }}>
      <View className="relative min-w-0 overflow-hidden" style={{ width: '60%', minHeight: 180 }}>{media}</View>
      <View className="min-w-0 justify-center gap-3 p-3" style={{ width: '40%' }}>{children}</View>
    </View>
  );
}
