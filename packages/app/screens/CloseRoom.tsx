import { Link } from 'solito/link';
import { Platform } from 'react-native';
import { X } from '@acme/ui/icons';
import { FOCUS_RING } from '@acme/ui/control-look';
import { useSafeInsets } from '@acme/ui/use-safe-insets';
import { View } from '@acme/ui/tw';

export function CloseRoom({ handle, finish }: { handle: string; finish?: string }) {
  const inset = useSafeInsets();
  return (
    <View className="absolute left-[max(1rem,env(safe-area-inset-left))] top-[max(1rem,env(safe-area-inset-top))] z-20"
      style={Platform.OS === 'web' ? undefined : { top: inset.top + 12, left: inset.left + 12 }}>
      <Link replace href={`/products/${handle}/configure${finish ? `?variant=${encodeURIComponent(finish)}` : ''}`} aria-label="Close XR and return to configure" className={`block rounded-control ${FOCUS_RING}`}>
        <View className="h-12 w-12 items-center justify-center rounded-control bg-accent shadow-raised">
          <X aria-hidden size={24} className="text-on-accent" />
        </View>
      </Link>
    </View>
  );
}
