'use client';

import { H1, H2, Section, View } from '@acme/ui/tw';
import { useBusinessModule } from '../../business/modules-context';
import { accountCopy } from '../../copy/account';
import { entryLabel, entryPath } from '../../navigation/registry';
import { StorefrontPage } from '../StorefrontPage';
import { StorefrontSectionPhoto } from '../StorefrontSectionPhoto';
import { AccountRow } from './AccountRow';
import type { AccountFrameProps } from './AccountFrame.types';

const workspaceCopy = {
  ordersHeading: 'Orders and delivery',
  ordersRowNote: 'Find receipts and open your order history.',
  trackingRowNote: 'Check the status of pieces on their way.',
  returnsRowNote: 'See eligible orders and start a return.',
  settingsHeading: 'Account settings',
} as const;

export const showOrdersInProfile = false;

export function AccountFrame({ signedIn, links, settings, children }: AccountFrameProps) {
  return (
    <StorefrontPage className="bg-bg"
      contentContainerClassName="mx-auto w-full max-w-content-wide gap-8 px-4 pb-20 pt-8 md:gap-12 md:px-10 md:pt-12">
      <H1 className="my-0 font-display text-5xl font-bold leading-none tracking-tight text-text md:text-7xl">{accountCopy.title}</H1>
      {signedIn ? (
        <View className="grid min-w-0 gap-10 border-t border-border pt-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16 lg:pt-8">
          <View className="min-w-0 gap-8">
            <View className="min-w-0">
              <View className="relative h-32 overflow-hidden bg-atelier-walnut md:h-40">
                <StorefrontSectionPhoto asset="products/arc-sofa-lifestyle" priority rounded={false}
                  sizes="(min-width: 64rem) 34vw, 100vw" className="absolute inset-0" />
              </View>
              <View className="z-10 -mt-6 mr-4 min-w-0 border border-border bg-surface-raised p-4 md:mr-8 md:p-6">
                {children}
              </View>
            </View>
            {links}
          </View>
          <View className="min-w-0 gap-10">
            <AccountOrderLinks />
            <Section aria-labelledby="account-settings" className="min-w-0 gap-6">
              <H2 id="account-settings" className="my-0 font-display text-2xl font-semibold text-text md:text-3xl">{workspaceCopy.settingsHeading}</H2>
              {settings}
            </Section>
          </View>
        </View>
      ) : (
        <>
          <View className="grid min-w-0 gap-0 border-y border-border md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <View className="relative h-40 min-w-0 overflow-hidden bg-atelier-walnut md:h-full md:min-h-96">
              <StorefrontSectionPhoto asset="heroes/showroom-hero" priority rounded={false}
                sizes="(min-width: 48rem) 58vw, 100vw" className="absolute inset-0" />
            </View>
            <View className="min-w-0 justify-center bg-surface-raised px-4 py-6 sm:px-8 md:px-8 md:py-10 lg:px-12">
              <View className="w-full max-w-content-measure gap-5 self-center">{children}</View>
            </View>
          </View>
          <View className="w-full max-w-content-measure">{links}</View>
        </>
      )}
    </StorefrontPage>
  );
}

function AccountOrderLinks() {
  const tracking = useBusinessModule('delivery-tracking');
  const returns = useBusinessModule('returns');
  return (
    <Section aria-labelledby="account-orders" className="min-w-0 gap-3">
      <H2 id="account-orders" className="my-0 font-display text-3xl font-semibold leading-tight text-text md:text-4xl">{workspaceCopy.ordersHeading}</H2>
      <View className="border-b border-border">
        <AccountRow href={entryPath('orders')} label={entryLabel('orders')} note={workspaceCopy.ordersRowNote} />
        {tracking ? <AccountRow href={entryPath('order-tracking')} label={entryLabel('order-tracking')} note={workspaceCopy.trackingRowNote} /> : null}
        {returns ? <AccountRow href={entryPath('returns')} label={entryLabel('returns')} note={workspaceCopy.returnsRowNote} /> : null}
      </View>
    </Section>
  );
}
