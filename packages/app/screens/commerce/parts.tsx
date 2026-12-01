'use client';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { imageByKey } from '@acme/assets/images';
import { isImageKey } from '@acme/assets/images/keys';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { formatMoney } from '../../storefront/money';
import { moneyFromMedusa } from '../../storefront/product-detail';

// The frame and pieces the bag, checkout and account commerce screens share.
// Type and spacing follow the product page (docs/design/STORE-CONTRACT.md):
// Anybody Expanded display for headings, the sans for reading, tabular figures for
// every amount, one filled button per screen.

export const ACTION =
  'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/** A commerce screen: native titles it in the stack header, web carries an h1. */
export function CommercePage({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <StorefrontPage
      className="flex-1 bg-bg"
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerClassName={`w-full ${wide ? 'max-w-content-wide' : 'max-w-content-measure'} gap-8 self-center px-4 pb-24 pt-8 md:px-10`}
    >
      {Platform.OS === 'web' ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{title}</H1> : null}
      {children}
    </StorefrontPage>
  );
}

/** A titled block with an h2, labelled for screen readers. */
export function Block({ id, heading, body, children, aside }: { id: string; heading: string; body?: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <Section aria-labelledby={`${id}-heading`} className="gap-4 border-t border-border pt-6">
      <View className="flex-row items-baseline justify-between gap-4">
        <H2 id={`${id}-heading`} className="my-0 font-display text-xl font-semibold text-text">
          {heading}
        </H2>
        {aside}
      </View>
      {body ? <P className="my-0 font-sans text-base text-text-muted">{body}</P> : null}
      {children}
    </Section>
  );
}

/** An empty, signed-out or failed screen: what happened and the one way on. */
export function StateBlock({ id, heading, body, action, href, onPress }: { id: string; heading: string; body: string; action: string; href?: string; onPress?: () => void }) {
  const button = (
    <View className={ACTION}>
      <Text className="font-sans text-base font-semibold text-on-cta">{action}</Text>
    </View>
  );
  return (
    <Block id={id} heading={heading} body={body}>
      {href ? <Link href={href}>{button}</Link> : <PressAction label={action} onPress={onPress ?? (() => undefined)} />}
    </Block>
  );
}

/** A filled action that is a button, not a link. */
export function PressAction({ label, onPress, busy = false, disabled = false, look = 'primary' }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; look?: 'primary' | 'secondary' }) {
  const off = busy || disabled;
  const face = look === 'primary' ? 'bg-cta' : 'border-2 border-text-muted bg-surface-raised';
  const text = look === 'primary' ? 'text-on-cta' : 'text-text';
  return (
    <Pressable
      role="button"
      aria-disabled={off}
      aria-busy={busy}
      onPress={off ? undefined : onPress}
      className={`min-h-12 items-center justify-center self-start px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${face} ${off ? 'opacity-60' : ''}`}
    >
      <Text className={`font-sans text-base font-semibold ${text}`}>{label}</Text>
    </Pressable>
  );
}

/** A Medusa amount, formatted; nothing when Medusa sent none. */
export function Amount({ amount, currency, className }: { amount: number | null | undefined; currency: string | null | undefined; className?: string }) {
  const money = moneyFromMedusa(amount, currency);
  return <Text className={`font-sans tabular-nums lining-nums text-text ${className ?? ''}`}>{money ? formatMoney(money) : ''}</Text>;
}

/** One summary row: a label and Medusa's amount, or a sentence in its place. */
export function SummaryRow({ label, amount, currency, note, strong = false, negative = false }: { label: string; amount?: number | null; currency?: string | null; note?: string; strong?: boolean; negative?: boolean }) {
  const size = strong ? 'text-2xl font-semibold' : 'text-base';
  return (
    <View className="flex-row items-baseline justify-between gap-4 py-1">
      <Text className={`font-sans ${strong ? 'text-lg font-semibold' : 'text-base'} text-text`}>{label}</Text>
      {note !== undefined ? (
        <Text className="font-sans text-base text-text-muted">{note}</Text>
      ) : (
        <Amount amount={negative && typeof amount === 'number' ? -amount : amount} currency={currency} className={size} />
      )}
    </View>
  );
}

/** The bundled packshot for a lead product's handle, when the app carries one. */
export function LineThumbnail({ handle, alt }: { handle: string | null | undefined; alt: string }) {
  const key = `products/${handle ?? ''}-packshot`;
  if (!isImageKey(key)) return <View className="h-24 w-20 bg-surface-sunken" />;
  return <Photo image={imageByKey(key)} alt={alt} className="h-24 w-20 bg-surface-sunken" sizes="80px" />;
}

/** "Nov 29, 2026". `calendarDay` for a date with no time (a delivery day), read in UTC so it never shifts a day. */
export const formatDate = (iso: string | Date | null | undefined, calendarDay = false): string => {
  if (!iso) return '';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', ...(calendarDay ? { timeZone: 'UTC' } : {}) });
};

/** Loading placeholder blocks in the page's own tokens. */
export function LinesSkeleton({ label }: { label: string }) {
  return (
    <View role="status" aria-label={label} aria-busy className="gap-4 border-t border-border pt-6">
      {Platform.OS === 'web' ? <Text className="sr-only">{label}</Text> : null}
      {[0, 1].map((i) => (
        <View key={i} className="flex-row gap-4">
          <View className="h-24 w-20 bg-surface-sunken" />
          <View className="flex-1 gap-2">
            <View className="h-5 w-2/3 bg-surface-sunken" />
            <View className="h-4 w-1/3 bg-surface-sunken" />
          </View>
        </View>
      ))}
    </View>
  );
}
