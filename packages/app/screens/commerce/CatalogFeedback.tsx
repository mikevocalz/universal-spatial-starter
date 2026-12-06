'use client';
import { Button } from '@acme/ui/Button';
import { P, View } from '@acme/ui/tw';
import { catalogCopy } from '../../copy/catalog';
import { CatalogEmpty } from './CatalogEmpty';

type Props = {
  status: 'ready' | 'error'; hasProducts: boolean; filtered: boolean; nextOffset: number | null;
  onClear(): void; onRetry(): void; onMore(offset: number): void;
};

/** Empty, retry and pagination controls are needed only once the catalog replies. */
export function CatalogFeedback({ status, hasProducts, filtered, nextOffset, onClear, onRetry, onMore }: Props) {
  return (
    <>
    {status === 'ready' && !hasProducts && nextOffset === null ? (
      <View accessibilityLiveRegion="polite">
        <CatalogEmpty filtered={filtered} onClear={onClear} />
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
