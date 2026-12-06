'use client';
import { websiteHeaderPlacement, type AdaptiveNavigationPlacement } from './adaptive-navigation';

export function useAdaptiveNavigationPlacement(): AdaptiveNavigationPlacement {
  return websiteHeaderPlacement;
}
