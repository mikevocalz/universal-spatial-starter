'use client';
import { StorefrontPage } from '../StorefrontPage';
import { CatalogSection } from './CatalogSection';

export function CollectionScreen({ slug }: { slug: string }) {
  const name = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  return <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
    <CatalogSection key={slug} title={name} collection={name} />
  </StorefrontPage>;
}
