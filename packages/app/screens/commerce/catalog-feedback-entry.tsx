'use client';
import { lazy } from 'react';

export const CatalogFeedback = lazy(() => import('./CatalogFeedback').then((m) => ({ default: m.CatalogFeedback })));
export const CatalogCategoryChips = lazy(() => import('./CatalogCategoryChips').then((m) => ({ default: m.CatalogCategoryChips })));
