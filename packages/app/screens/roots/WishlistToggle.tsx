'use client';
import { useEffect } from 'react';
import { LinkButton } from '@acme/ui/LinkButton';
import { CONTROL_BASE, CONTROL_HEIGHT, CONTROL_LABEL, CONTROL_PAD, LOOK_FACE } from '@acme/ui/control-look';
import { Pressable, Text, View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { entryPath } from '../../navigation/registry';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { loadWishlist, setSaved, useWishlist } from '../../storefront/wishlist';

export function WishlistToggle({ productId }: { productId: string }) {
  const session = auth().useSession();
  const signedIn = session.user !== null;
  const saved = useWishlist((s) => s.productIds.includes(productId));
  const pending = useWishlist((s) => s.pending.includes(productId));
  const failed = useWishlist((s) => s.failedId === productId);
  useEffect(() => {
    if (signedIn) void loadWishlist();
  }, [signedIn]);
  if (session.isPending) return null;
  if (!signedIn) {
    return (
      <LinkButton variant="link" href={entryPath('sign-in')} title={wishlistCopy.signInToSave} />
    );
  }
  return (
    <View className="items-start gap-2">
      <Pressable
        role="switch"
        aria-checked={saved}
        aria-busy={pending}
        disabled={pending}
        onPress={() => void setSaved(productId, !saved)}
        className={`self-start ${CONTROL_BASE} ${CONTROL_HEIGHT.md} ${CONTROL_PAD.md} ${LOOK_FACE.ghost.face}`}
      >
        <Text className={`font-display tracking-wide ${CONTROL_LABEL.md} ${LOOK_FACE.ghost.label}`}>{saved ? wishlistCopy.unsave : wishlistCopy.save}</Text>
      </Pressable>
      {failed ? <Text role="alert" className="text-text">{wishlistCopy.changeFailed}</Text> : null}
    </View>
  );
}
