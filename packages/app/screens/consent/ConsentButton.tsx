'use client';
import { Pressable, Text, View } from '@acme/ui/tw';

/**
 * NATIVE. The kit's outline Button look (leaf, sm): a night face in a 2px
 * leaf frame over a leaf depth plate, built from @acme/ui/tw primitives.
 * Not the kit Button itself: its corner-cut frame draws with Skia on native,
 * which would put ~280 KB of Skia and its reconciler into the Hermes bundle
 * for two buttons the app shows once (docs/analytics/posthog.md, "Bundle
 * cost"). Square corners for the same reason. Both consent answers use this
 * one control, so they always carry the same weight.
 */
export function ConsentButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable role="button" aria-label={title} onPress={onPress} className="min-h-11 flex-1 pb-1 pr-1 active:translate-x-[3px] active:translate-y-[3px] md:flex-none">
      <View aria-hidden className="absolute bottom-0 left-1 right-0 top-1 bg-leaf-900" />
      <View className="min-h-11 items-center justify-center border-2 border-leaf-500 bg-ink-950 px-5 py-2.5">
        <Text className="font-display text-sm tracking-wide text-leaf-400 md:text-base">{title}</Text>
      </View>
    </Pressable>
  );
}
