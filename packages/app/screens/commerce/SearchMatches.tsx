'use client';
import { Link, Text, View } from '@acme/ui/html/elements';
import { Photo } from '@acme/ui/Photo';
import { photoSource } from '../../content/photo-source';
import { formatMoney } from '../../storefront/money';
import type { ProductDetail } from '../../storefront/product-detail';

export function SearchMatches({ items }: { items: ProductDetail[] }) {
  return <View className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {items.map(product => <Link key={product.content.handle} href={'/products/' + encodeURIComponent(product.content.handle)} className={'flex min-w-0 items-center gap-3 rounded-control text-text focus-visible:outline-2 focus-visible:outline-focus'}>
                {product.content.gallery[0] ? <Photo image={photoSource(product.content.gallery[0])} alt="" sizes="80px" className="size-16 shrink-0 bg-surface-sunken md:size-20"/> : null}
                <View className="min-w-0"><Text className="block font-sans text-sm font-semibold">{product.content.title}</Text>
                {product.priceFrom ? <Text className="block text-sm text-text-muted">{formatMoney(product.priceFrom)}</Text> : null}</View>
              </Link>)}
            </View>;
}
