import type { ReactNode } from 'react';
import { View } from '@acme/ui/tw';
import type { HomeChapterTone } from './home-chapter-tone';

export function HomeBentoMotion({ children }: { children: ReactNode }) {
  return children;
}

export function HomeEditorialMotion({ children, className }: { children: ReactNode; className: string }) {
  return <View className={className}>{children}</View>;
}

export function HomeMaterialMotion({ children }: { children: ReactNode; selection: string | null }) {
  return children;
}

export function HomeChapterBackdrop({ children }: { children: ReactNode }) {
  return children;
}

export function HomeChapter({ children }: { children: ReactNode; tone: HomeChapterTone }) {
  return children;
}
