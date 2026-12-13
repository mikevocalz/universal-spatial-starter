'use client';
import { lazy, Suspense, useEffect } from 'react';
import { Button } from '@acme/ui/Button';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { P, View } from '@acme/ui/tw';
import { contentOrigin } from '../../content/origin';
import { publishedCollectionName } from '../../content/published-catalog';
import { RouteButton } from '../account/route-button';
import { StorefrontPage } from '../StorefrontPage';

const CatalogSection = lazy(() => import('./CatalogSection').then(m => ({ default: m.CatalogSection })));

export function CollectionScreen({ slug }: { slug: string }) {
  const store = useInstanceStore<{ attempt: number; result?: { slug: string; name: string | null }; failed: boolean }>(() => ({ attempt: 0, failed: false }));
  const { result, attempt, failed } = useStore(store);
  useEffect(() => {
    let current = true;
    void publishedCollectionName(contentOrigin(), slug).then(name => { if (current) store.setState({ result: { slug, name }, failed: false }); })
      .catch(() => { if (current) store.setState({ result: undefined, failed: true }); });
    return () => { current = false; };
  }, [attempt, slug, store]);
  const name = result?.slug === slug ? result.name : undefined;
  return <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
    {name ? <Suspense fallback={<P role="status">Loading collection…</P>}><CatalogSection key={slug} title={name} collection={name} /></Suspense> : <View className="gap-4 p-6">
      <P role="status">{failed ? 'The collection could not be loaded.' : name === null ? 'This collection is unavailable.' : 'Loading collection…'}</P>
      {failed && <Button title="Try again" onPress={() => store.setState(s => ({ attempt: s.attempt + 1, failed: false }))} />}
      {(failed || name === null) && <RouteButton href="/shop" title="Browse the shop" />}
    </View>}
  </StorefrontPage>;
}
