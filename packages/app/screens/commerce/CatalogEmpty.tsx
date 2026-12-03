'use client';
import { EmptyState } from '@acme/ui/EmptyState';
import { Button } from '@acme/ui/Button';
import { LinkButton } from '@acme/ui/LinkButton';
import { motifImage } from '@acme/assets/motif';
import { catalogCopy } from '../../copy/catalog';
import { useBusinessModule } from '../../business/modules-context';
import { entryPath } from '../../navigation/registry';

/**
 * Shop and Search with nothing to list: a search or filter that matched
 * nothing (one way out: clear them) or an empty catalog (the showroom).
 * Its own module, loaded by CatalogSection when a list comes back empty, so
 * the EmptyState motion, the motif table and the route registry stay out of
 * the catalog's first load.
 */
export function CatalogEmpty({ filtered, onClear }: { filtered: boolean; onClear: () => void }) {
  const showroom = useBusinessModule('showroom');
  return filtered ? (
    <EmptyState
      titleLevel={2}
      art={motifImage('empty')}
      title={catalogCopy.noMatchHeading}
      description={catalogCopy.noMatchBody}
      action={<Button variant="outline" title={catalogCopy.clearFilters} onPress={onClear} />}
    />
  ) : (
    <EmptyState
      titleLevel={2}
      art={motifImage('empty')}
      title={catalogCopy.emptyHeading}
      description={catalogCopy.emptyBody}
      action={showroom ? <LinkButton variant="outline" href={entryPath('showroom')} title={catalogCopy.emptyAction} /> : undefined}
    />
  );
}
