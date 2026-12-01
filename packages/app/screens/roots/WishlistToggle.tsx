'use client';
import { useEffect } from 'react';
import { Link } from 'solito/link';
import { Pressable, Text, View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { entryPath } from '../../navigation/registry';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { loadWishlist, setSaved, useWishlist } from '../../storefront/wishlist';

const reading = 'font-sans text-text';

export function WishlistToggle({ productId }: { productId: string }) {
  const session = auth().useSession();
  const signedIn = session.user !== null;
  const saved = useWishlist((s) => s.productIds.includes(productId));
  const pending = useWishlist((s) => s.pending.includes(productId));
  useEffect(() => {
    if (signedIn) void loadWishlist();
  }, [signedIn]);
  if (session.isPending) return null;
  if (!signedIn) {
    return (
      <Link href={entryPath('sign-in')}>
        <View className="min-h-11 justify-center">
          <Text className={`${reading} text-base underline`}>{wishlistCopy.signInToSave}</Text>
        </View>
      </Link>
    );
  }
  return (
    <Pressable
      role="switch"
      aria-checked={saved}
      aria-busy={pending}
      onPress={() => void setSaved(productId, !saved)}
      className="min-h-11 justify-center self-start focus-visible:outline-2 focus-visible:outline-focus"
    >
      <Text className={`${reading} text-base underline`}>{saved ? wishlistCopy.unsave : wishlistCopy.save}</Text>
    </Pressable>
  );
}
