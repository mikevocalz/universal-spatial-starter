'use client';
import { EmptyState } from '@acme/ui/EmptyState';
import { Button } from '@acme/ui/Button';
import { LinkButton } from '@acme/ui/LinkButton';
import { motifImage } from '@acme/assets/motif';
import { catalogCopy as catalogInterface } from '../../copy/catalog';
import type { CatalogInterface } from '../../copy/storefront-interface';
import { useBusinessModule } from '../../business/modules-context';
import { entryPath } from '../../navigation/registry';

/**
 * Shop and Search with nothing to list: a search or filter that matched
 * nothing (one way out: clear them) or an empty catalog (the showroom).
 * Its own module, loaded by CatalogSection when a list comes back empty, so
 * the EmptyState motion, the motif table and the route registry stay out of
 * the catalog's first load.
 */
export function CatalogEmpty({ filtered, onClear, copy = catalogInterface }: { filtered: boolean; onClear: () => void; copy?: CatalogInterface }) {
  const showroom = useBusinessModule('showroom');
  return filtered ? (
    <EmptyState
      titleLevel={2}
      art={motifImage('empty')}
      title={copy.noMatchHeading}
      description={copy.noMatchBody}
      action={<Button variant="outline" title={copy.clearFilters} onPress={onClear} />}
    />
  ) : (
    <EmptyState
      titleLevel={2}
      art={motifImage('empty')}
      title={copy.emptyHeading}
      description={copy.emptyBody}
      action={showroom ? <LinkButton variant="outline" href={entryPath('showroom')} title={copy.emptyAction} /> : undefined}
    />
  );
}
