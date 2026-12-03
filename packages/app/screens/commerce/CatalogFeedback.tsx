'use client';
import { Button } from '@acme/ui/Button';
import { LinkButton } from '@acme/ui/LinkButton';
import { P, View } from '@acme/ui/tw';
import { LazyEmptyState as EmptyState } from '../../content/lazy-empty-state';
import { catalogCopy } from '../../copy/catalog';
import { entryPath } from '../../navigation/registry';

type Props = {
  status: 'ready' | 'error'; hasProducts: boolean; filtered: boolean; nextOffset: number | null;
  onClear(): void; onRetry(): void; onMore(offset: number): void;
};

/** Empty, retry and pagination controls are needed only once the catalog replies. */
export function CatalogFeedback({ status, hasProducts, filtered, nextOffset, onClear, onRetry, onMore }: Props) {
  return (
    <>
    {status === 'ready' && !hasProducts ? (
      <View accessibilityLiveRegion="polite">
        {filtered ? (
          <EmptyState
            titleLevel={2}
            motif="empty"
            title={catalogCopy.noMatchHeading}
            description={catalogCopy.noMatchBody}
            action={<Button variant="outline" title={catalogCopy.clearFilters} onPress={onClear} />}
          />
        ) : (
          <EmptyState
            titleLevel={2}
            motif="empty"
            title={catalogCopy.emptyHeading}
            description={catalogCopy.emptyBody}
            action={<LinkButton variant="outline" href={entryPath('showroom')} title={catalogCopy.emptyAction} />}
          />
        )}
      </View>
    ) : null}
    {status === 'error' ? (
      <View className="gap-3">
        <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.failed}</P>
        <Button variant="outline" title={catalogCopy.retry} onPress={onRetry} className="self-start" />
      </View>
    ) : null}
    {status === 'ready' && nextOffset !== null
      ? <Button variant="outline" title={catalogCopy.more} onPress={() => onMore(nextOffset)} className="self-start" />
      : null}
    </>
  );
}
