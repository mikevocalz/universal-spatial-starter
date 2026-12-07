import { KeyboardAwareScroll } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { StorefrontSectionPhoto } from '../StorefrontSectionPhoto';
import type { AccountFrameProps } from './AccountFrame.types';

export const showOrdersInProfile = true;

export function AccountFrame({ signedIn, links, settings, children }: AccountFrameProps) {
  return (
    <KeyboardAwareScroll className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled"
      contentContainerClassName="w-full max-w-content-wide gap-8 self-center px-4 pb-24 pt-4 md:gap-12 md:px-10 md:pt-8">
      <View className="overflow-hidden rounded-media border border-border bg-surface-raised md:flex-row">
        <View className="relative h-36 overflow-hidden bg-surface-sunken md:h-auto md:min-h-80 md:w-1/2">
          <StorefrontSectionPhoto asset="heroes/showroom-hero" priority rounded={false}
            sizes="(min-width: 48rem) 50vw, 100vw" className="absolute inset-0" />
        </View>
        <View className="min-w-0 justify-center p-5 md:flex-1 md:p-8 lg:p-12">{children}</View>
      </View>
      <View className="gap-8 md:flex-row md:items-start md:gap-12">
        <View className={signedIn ? 'min-w-0 md:w-1/3' : 'w-full'}>
          {links}
        </View>
        {signedIn ? <View className="min-w-0 gap-8 md:flex-1">{settings}</View> : null}
      </View>
    </KeyboardAwareScroll>
  );
}
