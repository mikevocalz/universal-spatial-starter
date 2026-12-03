'use client';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { imageByKey, swatchImage } from '@acme/assets/images';
import { isImageKey } from '@acme/assets/images/keys';
import { MOTIF } from '@acme/assets/motif';
import { Button, Card, EmptyState, LoadingSkeleton } from '@acme/ui';
import { CONTROL_BASE, CONTROL_HEIGHT, CONTROL_LABEL, CONTROL_PAD, LINK_TEXT, LOOK_FACE, type ButtonVariant } from '@acme/ui/control-look';
import { Aside } from '@acme/ui/html';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { MATERIALS, type Material } from '../../storefront/materials';
import { formatMoney } from '../../storefront/money';
import { moneyFromMedusa } from '../../storefront/product-detail';

// The frame and pieces the bag, checkout and order screens share, built on
// the kit: Card for the rounded panels, Button for in-place actions,
// EmptyState with the Plainsawn motif for empty, signed-out and failed
// screens, LoadingSkeleton while Medusa answers. One solid action per view;
// everything else is outline, ghost or a LINK_TEXT link. Every amount is
// Medusa's, formatted once by `formatMoney` in tabular lining figures.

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

/**
 * A titled block with an h2, labelled for screen readers. `flush` drops the
 * hairline above it, for a block that opens a card.
 */
export function Block({ id, heading, body, children, aside, flush = false }: { id: string; heading: string; body?: string; children?: ReactNode; aside?: ReactNode; flush?: boolean }) {
  return (
    <Section aria-labelledby={`${id}-heading`} className={`gap-4 ${flush ? '' : 'border-t border-border pt-6'}`}>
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

/** A rounded raised panel (kit Card) holding one titled block. */
export function PanelBlock({ id, heading, body, children, aside }: { id: string; heading: string; body?: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <Card size="md" className="gap-4">
      <Block id={id} heading={heading} body={body} aside={aside} flush>
        {children}
      </Block>
    </Card>
  );
}

/** The order summary column: an aside in a kit Card, sticky beside the form from 1024 px, named by its block's heading. */
export function SummaryAside({ children, labelledBy }: { children: ReactNode; labelledBy: string }) {
  return (
    <Aside aria-labelledby={labelledBy} className="lg:sticky lg:top-6 lg:basis-5/12">
      <Card size="md" className="gap-4">
        {children}
      </Card>
    </Aside>
  );
}

/**
 * A navigating action with the kit button face. Solito's Link keeps client
 * routing on web and the stack on native; the kit's LinkButton renders a
 * plain anchor, which reloads the page in the App Router (DECISIONS.md,
 * ui-web-purchase). The anchor takes focus, so the ring is drawn from inside.
 */
export function ActionLink({ href, label, variant = 'solid', fullWidth = false }: { href: string; label: string; variant?: ButtonVariant; fullWidth?: boolean }) {
  const look = LOOK_FACE[variant];
  return (
    <Link href={href}>
      <View
        className={`${CONTROL_BASE} ${CONTROL_HEIGHT.lg} ${CONTROL_PAD.lg} ${look.face} ${fullWidth ? 'w-full' : 'self-start'} in-focus-visible:ring-2 in-focus-visible:ring-focus in-focus-visible:ring-offset-2 in-focus-visible:ring-offset-bg`}
      >
        <Text className={`whitespace-nowrap font-display tracking-wide ${CONTROL_LABEL.lg} ${look.label}`}>{label}</Text>
      </View>
    </Link>
  );
}

/** An inline text link (ink with an underline) for quiet exits such as "Back to my orders". */
export function TextAction({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href}>
      <View className="min-h-11 justify-center self-start rounded-xs in-focus-visible:ring-2 in-focus-visible:ring-focus">
        <Text className={`font-sans text-base ${LINK_TEXT}`}>{label}</Text>
      </View>
    </Link>
  );
}

/** The text-link look on an in-place action: "Change" on a finished checkout step, "Remove" on a bag line. */
export function ChangeLink({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel?: string; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      aria-label={accessibilityLabel}
      onPress={onPress}
      className="min-h-11 justify-center rounded-xs px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <Text className={`font-sans text-base ${LINK_TEXT}`}>{label}</Text>
    </Pressable>
  );
}

/**
 * An empty, signed-out or failed screen: the Plainsawn motif, what happened
 * and the one way on, as the view's single solid action.
 */
export function StateBlock({ id, heading, body, action, href, onPress }: { id: string; heading: string; body: string; action: string; href?: string; onPress?: () => void }) {
  return (
    <Section aria-labelledby={`${id}-heading`}>
      <EmptyState
        art={MOTIF.empty}
        title={heading}
        titleLevel={2}
        titleId={`${id}-heading`}
        description={body}
        action={href ? <ActionLink href={href} label={action} /> : <Button title={action} size="lg" onPress={onPress ?? (() => undefined)} />}
      />
    </Section>
  );
}

/** Kit Button under the name the native payment form and the labs checkout import. */
export function PressAction({ label, onPress, busy = false, disabled = false, look = 'primary' }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; look?: 'primary' | 'secondary' }) {
  return <Button title={label} size="lg" variant={look === 'primary' ? 'solid' : 'outline'} loading={busy} disabled={disabled} onPress={onPress} />;
}

/** A Medusa amount, formatted; nothing when Medusa sent none. */
export function Amount({ amount, currency, className }: { amount: number | null | undefined; currency: string | null | undefined; className?: string }) {
  const money = moneyFromMedusa(amount, currency);
  return <Text className={`font-sans tabular-nums lining-nums text-text ${className ?? ''}`}>{money ? formatMoney(money) : ''}</Text>;
}

/** A Medusa amount as text, for a slot that takes a string (an option's detail). */
export function amountText(amount: number | null | undefined, currency: string | null | undefined): string {
  const money = moneyFromMedusa(amount, currency);
  return money ? formatMoney(money) : '';
}

/** One summary row: a label and Medusa's amount, or a sentence in its place. */
export function SummaryRow({ label, amount, currency, note, strong = false, negative = false }: { label: string; amount?: number | null; currency?: string | null; note?: string; strong?: boolean; negative?: boolean }) {
  return (
    <View className="flex-row items-baseline justify-between gap-4 py-1">
      <Text className={`font-sans ${strong ? 'text-lg font-semibold' : 'text-base'} text-text`}>{label}</Text>
      {note !== undefined ? (
        <Text className="text-right font-sans text-base text-text-muted">{note}</Text>
      ) : (
        <Amount amount={negative && typeof amount === 'number' ? -amount : amount} currency={currency} className={strong ? 'text-2xl font-semibold' : 'text-base'} />
      )}
    </View>
  );
}

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/**
 * The catalog material a Medusa line names in `variant_title` ("Ivory
 * boucle"), matched by name in the shop's material model; null when the
 * line names something the model does not carry.
 */
export function lineMaterial(variantTitle: string | null | undefined): Material | null {
  if (!variantTitle) return null;
  const key = fold(variantTitle);
  return MATERIALS.find((m) => fold(m.name) === key) ?? null;
}

/** The material's display name ("Ivory bouclé"), or Medusa's own title when the model has no match. */
export const materialName = (variantTitle: string | null | undefined): string => lineMaterial(variantTitle)?.name ?? variantTitle ?? '';

/**
 * A line's picture: the bundled 4:5 packshot with the chosen material's
 * swatch crossing its corner (STORE-CONTRACT §3, finish.md "float"). The
 * chip is 24 px at every size, 40 px on the large confirmation picture. A
 * piece with no packshot shows its material swatch in the 4:5 slot instead,
 * never an empty box.
 */
const THUMB = {
  sm: { box: 'h-15 w-12', chip: 'w-6 -bottom-1.5 -right-1.5', sizes: '48px' },
  md: { box: 'h-35 w-28', chip: 'w-6 -bottom-2 -right-2', sizes: '112px' },
  lg: { box: 'h-60 w-48 md:h-75 md:w-60', chip: 'w-16 md:w-20 -bottom-4 -right-4', sizes: '(min-width: 48rem) 240px, 192px' },
} as const;

export function LineThumbnail({ handle, variantTitle, alt, size = 'md' }: { handle: string | null | undefined; variantTitle?: string | null; alt: string; size?: keyof typeof THUMB }) {
  const t = THUMB[size];
  const material = lineMaterial(variantTitle);
  const key = `products/${handle ?? ''}-packshot`;
  if (!isImageKey(key)) {
    if (!material) return null;
    return <Photo image={swatchImage(material.id)} alt="" className={`${t.box} shrink-0 bg-surface-sunken`} sizes={t.sizes} />;
  }
  return (
    <View className={`relative ${t.box} shrink-0`}>
      <Photo image={imageByKey(key)} alt={alt} className={`${t.box} bg-surface-sunken`} sizes={t.sizes} priority={size === 'lg'} />
      {material ? (
        <View aria-hidden className={`absolute ${t.chip} overflow-hidden rounded-sm border-2 border-bg`}>
          <Photo image={swatchImage(material.id)} alt="" rounded={false} className="aspect-square w-full" sizes="80px" />
        </View>
      ) : null}
    </View>
  );
}

/**
 * The bag's sample card: one swatch per material the bag holds, named, the
 * way a showroom staples cuttings to an order. Only materials the catalog
 * model knows; nothing when there are none.
 */
export function MaterialCard({ heading, variantTitles }: { heading: string; variantTitles: readonly (string | null | undefined)[] }) {
  const seen = new Set<string>();
  const materials = variantTitles.map(lineMaterial).filter((m): m is Material => m !== null && !seen.has(m.id) && (seen.add(m.id), true));
  if (materials.length === 0) return null;
  return (
    <View className="gap-3">
      <Text className="font-sans text-sm font-semibold text-text">{heading}</Text>
      <View role="list" className="flex-row flex-wrap gap-4">
        {materials.map((m) => (
          <View role="listitem" key={m.id} className="w-16 gap-1.5">
            <Photo image={swatchImage(m.id)} alt="" className="aspect-square w-16 rounded-sm" sizes="64px" />
            <Text className="font-sans text-xs leading-snug text-text-muted">{m.name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** "Nov 29, 2026". `calendarDay` for a date with no time (a delivery day), read in UTC so it never shifts a day. */
export const formatDate = (iso: string | Date | null | undefined, calendarDay = false): string => {
  if (!iso) return '';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', ...(calendarDay ? { timeZone: 'UTC' } : {}) });
};

/** Loading blocks in the shape of what lands: a 4:5 thumbnail and two text lines per row. */
export function LinesSkeleton({ label }: { label: string }) {
  return (
    <View role="status" aria-label={label} aria-busy className="gap-6">
      {Platform.OS === 'web' ? <Text className="sr-only">{label}</Text> : null}
      {[0, 1].map((i) => (
        <View key={i} className="flex-row gap-4">
          <LoadingSkeleton variant="custom" className="h-25 w-20" />
          <View className="flex-1 gap-3 pt-1">
            <LoadingSkeleton className="w-2/3" />
            <LoadingSkeleton className="w-1/3" />
          </View>
        </View>
      ))}
    </View>
  );
}
