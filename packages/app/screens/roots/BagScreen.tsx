'use client';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import type { StoreCart, StoreCartLineItem } from '@acme/commerce/storefront/types';
import { ErrorMessage } from '@acme/ui';
import { isImageKey, imageByKey } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { entryPath } from '../../navigation/registry';
import { BookSkeleton, display, filled, isMaterialId, materialOf, reading, spec, StateNotice, swatchOf, textLink, useOnline } from '../../storefront/book/parts';
import { bagStore, useBag } from '../../storefront/bag';
import { MATERIALS, type MaterialId } from '../../storefront/materials';
import { formatMoney } from '../../storefront/money';
import { moneyFromMedusa } from '../../storefront/product-detail';
import { fill } from '../../storefront/copy-model';
import { useCopy } from '../../storefront/storefront-copy';

/**
 * The bag (R13, critic round 1 change 5): the Medusa cart this device holds
 * (docs/evidence/M2/DECISIONS.md decision 3), drawn as pages of the sample
 * book. Each line carries its cloth: the swatch is the ground of the line's
 * plate and the packshot sits over it, as on the product page. Every amount
 * is Medusa's; a change sends the line and the new quantity and shows the
 * cart Medusa answers with. Delivery and tax are priced at checkout.
 */

/** The cloth a line was bought in: Medusa's option values first, then the variant title. */
export function clothOfLine(item: Pick<StoreCartLineItem, 'variant_title'> & { variant?: { options?: { value?: string | null }[] | null } | null }): MaterialId | null {
  for (const option of item.variant?.options ?? []) if (isMaterialId(option.value)) return option.value;
  const title = (item.variant_title ?? '').toLowerCase();
  return MATERIALS.find((m) => title.includes(m.name.toLowerCase()) || title.includes(m.id))?.id ?? null;
}

function Amount({ amount, currency, className }: { amount: number | null | undefined; currency: string | null | undefined; className?: string }) {
  const money = moneyFromMedusa(amount, currency);
  return <Text className={`font-sans font-medium tabular-nums lining-nums text-text ${className ?? ''}`}>{money ? formatMoney(money) : ''}</Text>;
}

function Stepper({ quantity, label, onChange, disabled }: { quantity: number; label: string; onChange: (next: number) => void; disabled: boolean }) {
  const copy = useCopy('bag');
  const step = 'size-11 items-center justify-center border border-border-strong hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-focus';
  return (
    <View role="group" aria-label={`${copy.quantity}, ${label}`} className="flex-row items-center">
      <Pressable role="button" aria-label={`${copy.decrease}: ${label}`} aria-disabled={disabled || quantity <= 1} disabled={disabled || quantity <= 1} onPress={() => onChange(quantity - 1)} className={`${step} ${quantity <= 1 ? 'opacity-40' : ''}`}>
        <Text aria-hidden className="font-sans text-lg text-text">{'−'}</Text>
      </Pressable>
      <Text aria-live="polite" className="w-10 text-center font-sans text-base tabular-nums lining-nums text-text">{quantity}</Text>
      <Pressable role="button" aria-label={`${copy.increase}: ${label}`} aria-disabled={disabled} disabled={disabled} onPress={() => onChange(quantity + 1)} className={step}>
        <Text aria-hidden className="font-sans text-lg text-text">+</Text>
      </Pressable>
    </View>
  );
}

/** The line's plate: its cloth as the ground, the packshot crossing the cloth's corner. */
function LinePlate({ handle, cloth }: { handle: string | null | undefined; cloth: MaterialId | null }) {
  const key = `products/${handle ?? ''}-packshot`;
  return (
    <View className="relative w-28 shrink-0 pb-6 pr-6 md:w-40 md:pb-8 md:pr-8">
      {cloth ? <Photo image={swatchOf(cloth)} alt="" className="aspect-square w-full" sizes="(min-width: 48rem) 160px, 112px" /> : <View className="aspect-square w-full bg-surface-sunken" />}
      <View className="absolute bottom-0 right-0 w-[70%] bg-surface-raised p-1">
        {isImageKey(key) ? <Photo image={imageByKey(key)} alt="" className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 48rem) 112px, 80px" /> : <View className="aspect-[4/5] w-full bg-surface-sunken" />}
      </View>
    </View>
  );
}

function BagLine({ item, currency, offline }: { item: StoreCartLineItem; currency: string; offline: boolean }) {
  const copy = useCopy('bag');
  const title = item.product_title ?? item.title;
  const cloth = clothOfLine(item);
  const clothName = materialOf(cloth)?.name ?? item.variant_title ?? '';
  const unavailable = !item.variant_id;
  const { setQuantity, remove } = bagStore.getState();
  return (
    <View role="listitem" className="flex-row gap-4 border-b border-border py-6 md:gap-8">
      <LinePlate handle={item.product_handle} cloth={cloth} />
      <View className="min-w-0 flex-1 gap-3">
        <View className="gap-1 md:flex-row md:items-baseline md:justify-between md:gap-6">
          {item.product_handle ? (
            <Link href={`/products/${encodeURIComponent(item.product_handle)}${cloth ? `?material=${cloth}` : ''}`}>
              <Text className={`${display} text-xl font-black leading-tight underline-offset-4 hover:underline md:text-2xl`}>{title}</Text>
            </Link>
          ) : (
            <Text className={`${display} text-xl font-black leading-tight md:text-2xl`}>{title}</Text>
          )}
          <Amount amount={item.total ?? item.subtotal} currency={currency} className="text-lg" />
        </View>
        {clothName ? (
          <View className="flex-row items-center gap-2">
            {cloth ? <View className="size-5 overflow-hidden border border-border"><Photo image={swatchOf(cloth)} alt="" className="h-full w-full" sizes="20px" /></View> : null}
            <Text className={`${spec} text-sm`}>{copy.clothLabel}</Text>
            <Text className={`${reading} text-sm font-semibold`}>{clothName}</Text>
          </View>
        ) : null}
        {unavailable ? <Text className="font-sans text-sm font-semibold text-danger">{copy.unavailableLine}</Text> : null}
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          {unavailable ? <View /> : <Stepper quantity={item.quantity} label={title} disabled={offline} onChange={(next) => void setQuantity(item.id, next)} />}
          <Pressable role="button" aria-label={fill(copy.removeLine, { piece: title })} disabled={offline} onPress={() => void remove(item.id)} className="min-h-11 justify-center px-2 focus-visible:outline-2 focus-visible:outline-focus">
            <Text className={`${reading} text-base underline`}>{copy.remove}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function SummaryRow({ label, children, strong = false }: { label: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <View className="flex-row items-baseline justify-between gap-4 py-1.5">
      <Text className={`font-sans text-text ${strong ? 'text-lg font-semibold' : 'text-base'}`}>{label}</Text>
      {children}
    </View>
  );
}

function Summary({ cart, offline, blocked }: { cart: StoreCart; offline: boolean; blocked: boolean }) {
  const copy = useCopy('bag');
  const currency = cart.currency_code;
  const note = (text: string) => <Text className="max-w-[60%] text-right font-sans text-sm text-text-muted">{text}</Text>;
  const disabled = offline || blocked;
  return (
    <Section aria-labelledby="bag-summary" className={`gap-4 bg-surface-raised p-6 lg:w-96 ${Platform.OS === 'web' ? 'lg:sticky lg:top-6' : ''}`}>
      <H2 id="bag-summary" className={`${display} my-0 text-lg font-black`}>{copy.summaryHeading}</H2>
      <View>
        <SummaryRow label={copy.subtotal}><Amount amount={cart.item_subtotal} currency={currency} /></SummaryRow>
        {cart.discount_total ? <SummaryRow label={copy.discount}><Amount amount={-cart.discount_total} currency={currency} /></SummaryRow> : null}
        <SummaryRow label={copy.delivery}>{note(copy.deliveryValue)}</SummaryRow>
        <SummaryRow label={copy.tax}>{note(copy.taxValue)}</SummaryRow>
        <View className="mt-2 border-t border-border pt-3">
          <SummaryRow label={copy.piecesTotal} strong><Amount amount={cart.item_total} currency={currency} className="text-3xl font-semibold" /></SummaryRow>
        </View>
      </View>
      {disabled ? (
        <View className="gap-2">
          <View aria-disabled className={`${filled} self-stretch opacity-60`}><Text className="font-sans text-base font-semibold text-on-cta">{copy.checkout}</Text></View>
          <Text className="font-sans text-sm text-text-muted">{offline ? copy.offlineCheckout : copy.unavailableLine}</Text>
        </View>
      ) : (
        <Link href={entryPath('checkout')}>
          <View className={`${filled} self-stretch`}><Text className="font-sans text-base font-semibold text-on-cta">{copy.checkout}</Text></View>
        </Link>
      )}
    </Section>
  );
}

function BagHeading({ count }: { count?: number }) {
  const copy = useCopy('bag');
  const shared = useCopy('shared');
  return (
    <View className="flex-row flex-wrap items-baseline justify-between gap-3 border-b border-border pb-4">
      <H1 className={`${display} my-0 text-4xl font-black leading-none md:text-6xl`}>{copy.heading}</H1>
      {count !== undefined ? <Text className={`${spec} text-sm`}>{count === 1 ? shared.piecesOne : fill(shared.piecesMany, { count })}</Text> : null}
    </View>
  );
}

export function BagScreen() {
  const copy = useCopy('bag');
  const states = useCopy('states');
  const online = useOnline();
  const cart = useBag((s) => s.cart);
  const status = useBag((s) => s.status);
  const cartId = useBag((s) => s.cartId);
  const busy = useBag((s) => s.busy);
  const error = useBag((s) => s.error);
  const items = cart?.items ?? [];
  const page = 'w-full max-w-content-wide gap-8 self-center px-4 pb-24 pt-8 md:px-10';

  // `idle` is before the device's cart id is read: not yet "empty".
  if (!cart && (status === 'idle' || (cartId && status !== 'error'))) {
    return <StorefrontPage className="flex-1 bg-bg"><BookSkeleton variant="bag" /></StorefrontPage>;
  }
  if (!cart && status === 'error') {
    return (
      <StorefrontPage className="flex-1 bg-bg">
        <StateNotice id="bag-failed" live cloth={online ? 'terracotta-velvet' : 'charcoal-felt'} heading={online ? copy.loadFailedHeading : states.offlineHeading} body={online ? copy.loadFailedBody : states.offlineBody} action={{ label: states.retry, onPress: () => void bagStore.getState().load() }} />
      </StorefrontPage>
    );
  }
  if (!cart || items.length === 0) {
    return (
      <StorefrontPage className="flex-1 bg-bg">
        <StateNotice id="bag-empty" cloth="ivory-boucle" heading={copy.emptyHeading} body={copy.emptyBody} action={{ label: copy.emptyAction, href: '/' }} />
      </StorefrontPage>
    );
  }
  const offline = !online;
  const blocked = items.some((item) => !item.variant_id);
  const count = items.reduce((n, item) => n + item.quantity, 0);
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      <View className={page}>
        <BagHeading count={count} />
        {offline ? <Text accessibilityLiveRegion="polite" className="border-l-4 border-border-strong bg-surface-raised px-4 py-3 font-sans text-base text-text">{states.offlineBody}</Text> : null}
        <View className="gap-10 lg:flex-row lg:items-start lg:gap-16">
          <View className="min-w-0 gap-4 lg:flex-1">
            <View role="list" aria-busy={busy}>
              {items.map((item) => <BagLine key={item.id} item={item} currency={cart.currency_code} offline={offline} />)}
            </View>
            <View aria-live="polite">{busy ? <Text className="font-sans text-sm text-text-muted">{copy.updating}</Text> : null}</View>
            <ErrorMessage message={error ? (error.kind === 'refused' ? error.message : copy.changeFailed) : undefined} />
            <Link href="/"><View className={textLink}><Text className="font-sans text-base font-semibold text-accent underline">{copy.emptyAction}</Text></View></Link>
          </View>
          <Summary cart={cart} offline={offline} blocked={blocked} />
        </View>
      </View>
    </StorefrontPage>
  );
}
