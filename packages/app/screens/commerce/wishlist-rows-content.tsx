'use client';
import { Platform } from 'react-native';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { Button } from '@acme/ui/Button';
import { Link } from 'solito/link';
import { Card } from '@acme/ui/Card';
import { Photo } from '@acme/ui/Photo';
import { Text, View } from '@acme/ui/tw';
import { imageRef } from '../../content/model';
import { photoSource } from '../../content/photo-source';
import { formatMoney } from '../../storefront/money';
import { productDetail } from '../../storefront/product-detail';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { setSaved } from '../../storefront/wishlist';

export function WishlistRowsContent({ ids, products }: { ids: readonly string[]; products: readonly StoreProductWithContent[] }) {
  return (
    <View role="list" className="gap-6 md:flex-row md:flex-wrap">
      {ids.map((id) => {
        const product = products.find((p) => p.id === id);
        return <WishlistCard key={id} id={id} product={product ?? null} />;
      })}
    </View>
  );
}

function WishlistCard({ id, product }: { id: string; product: StoreProductWithContent | null }) {
  const detail = product ? productDetail(product, Platform.OS === 'web' ? 'web' : 'app') : null;
  const image = detail?.content.gallery[0] ?? (product?.thumbnail ? imageRef({ url: product.thumbnail, alt: product.title }) : null);
  const name = detail?.content.title ?? wishlistCopy.noLongerSold;
  return (
    <View role="listitem" className="gap-3 md:w-72">
      {product ? (
        <Link href={`/products/${product.handle}`}>
          <View className="gap-2">
            {image ? <Photo image={photoSource(image)} alt={image.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 48rem) 18rem, 100vw" /> : <Card padded={false} className="aspect-[4/5] w-full" />}
            <Text className="font-display text-lg font-semibold text-text">{name}</Text>
            {detail?.priceFrom ? <Text className="font-sans text-base tabular-nums lining-nums text-text">{formatMoney(detail.priceFrom)}</Text> : null}
          </View>
        </Link>
      ) : (
        <Text className="font-sans text-base text-text-muted">{name}</Text>
      )}
      <Button variant="ghost" size="sm" title={wishlistCopy.unsave} aria-label={wishlistCopy.remove(name)} onPress={() => void setSaved(id, false)} className="self-start" />
    </View>
  );
}
