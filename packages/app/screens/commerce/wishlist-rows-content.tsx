'use client';
import type { SavedProduct } from './WishlistScreen';
import { Button } from '@acme/ui/Button';
import { Link } from 'solito/link';
import { Card } from '@acme/ui/Card';
import { Photo } from '@acme/ui/Photo';
import { Text, View } from '@acme/ui/tw';
import { photoSource } from '../../content/photo-source';
import { formatMoney } from '../../storefront/money';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { setSaved, useWishlist } from '../../storefront/wishlist';

export function WishlistRowsContent({ ids, products }: { ids: readonly string[]; products: readonly SavedProduct[] }) {
  return (
    <View role="list" className="gap-6 md:flex-row md:flex-wrap">
      {ids.map((id) => {
        const product = products.find((p) => p.id === id);
        return <WishlistCard key={id} id={id} product={product ?? null} />;
      })}
    </View>
  );
}

function WishlistCard({ id, product }: { id: string; product: SavedProduct | null }) {
  const failed = useWishlist((s) => s.failedId === id);
  const pending = useWishlist((s) => s.pending.includes(id));
  const image = product?.content.gallery[0];
  const name = product?.content.title ?? wishlistCopy.noLongerSold;
  return (
    <View role="listitem" className="gap-3 md:w-72">
      {product ? (
        <Link href={`/products/${product.content.handle}`}>
          <View className="gap-2">
            {image ? <Photo image={{ ...photoSource(image), unoptimized: image.kind === 'remote' && (product.thumbnailFallback === true || product.contentSource === 'medusa') }} alt={image.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 48rem) 18rem, 100vw" /> : <Card padded={false} className="aspect-[4/5] w-full" />}
            <Text className="font-display text-lg font-semibold text-text">{name}</Text>
            {product?.priceFrom ? <Text className="font-sans text-base tabular-nums lining-nums text-text">{formatMoney(product.priceFrom)}</Text> : null}
          </View>
        </Link>
      ) : (
        <Text className="font-sans text-base text-text-muted">{name}</Text>
      )}
      <Button disabled={pending} variant="ghost" size="sm" title={wishlistCopy.unsave} aria-label={wishlistCopy.remove(name)} onPress={() => void setSaved(id, false)} className="self-start" />
      {failed ? <Text role="alert" className="text-text">{wishlistCopy.changeFailed}</Text> : null}
    </View>
  );
}
