'use client';
'use no memo';
// Out of the React Compiler: this renders a few times per visit, and its memo
// caches added about a quarter to this file in the iOS bundle, which is at its
// budget (docs/perf/budgets.json, ADR 0014).
// Built from the kit (Button, Card, Image): on web these screens load after
// the route's first JS (apps/web/app/(shell)/account/membership/lazy-screens.tsx),
// so the kit's weight stays out of the first-load budget.
import type { ReactNode } from 'react';
import { Linking } from 'react-native';
import { StorefrontSectionPhoto } from '../StorefrontSectionPhoto';
import { contentOrigin } from '../../content/origin';
import { useBusinessModule } from '../../business/modules-context';
import { Button, Card, Collapsible, NativeSlot, useInstanceStore, useStore } from '@acme/ui';
import { LINK_TEXT } from '@acme/ui/control-look';
import { DescriptionDetails, DescriptionList, DescriptionTerm, Link } from '@acme/ui/html';
import { H2, H3, P, Section, Text, View } from '@acme/ui/tw';
import { STUDIO_PLUS, type BillingSurface, type PlanConfig } from '@acme/billing';
import type { EntitlementView, RestorePhase } from '@acme/entitlements';
import { membershipCopy as copy, type MembershipStoreKind } from '../../copy/membership';
import { RouteButton } from '../account/route-button';

export const PLAN: PlanConfig = STUDIO_PLUS;

export function storeKindForSurface(surface: BillingSurface | undefined): MembershipStoreKind {
  if (surface === 'app_store' || surface === 'play_store') return surface;
  return surface === 'web_billing' ? 'web' : 'other';
}

export function storeKindForView(view: EntitlementView, fallback: MembershipStoreKind): MembershipStoreKind {
  if (view.store === 'app_store' || view.store === 'play_store') return view.store;
  if (view.store === 'rc_billing' || view.store === 'stripe') return 'web';
  return view.store ? 'other' : fallback;
}

/**
 * The membership actions on the kit Button: `primary` is the solid CTA (one
 * per view), `secondary` outline, `quiet` ghost. While `busy`, the label can
 * change to `busyLabel` and the kit spinner shows.
 */
export function ActionButton({
  label,
  onPress,
  variant = 'primary',
  busy = false,
  busyLabel,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'quiet';
  busy?: boolean;
  busyLabel?: string;
  disabled?: boolean;
}) {
  return (
    <Button
      title={busy && busyLabel ? busyLabel : label}
      onPress={onPress}
      variant={variant === 'primary' ? 'solid' : variant === 'secondary' ? 'outline' : 'ghost'}
      size="lg"
      loading={busy}
      disabled={disabled}
    />
  );
}

/** A navigation in the kit button face, through solito so native stays in the app. */
export function ActionLink({ href, label, variant = 'primary' }: { href: string; label: string; variant?: 'primary' | 'secondary' }) {
  return <RouteButton href={href} title={label} look={variant} />;
}

/** Opens a store or portal page. Only https links reach here (safeManagementUrl). */
export function openExternal(url: string): Promise<void> {
  return Linking.openURL(url).then(() => undefined);
}

export interface DetailRow {
  readonly key: string;
  readonly label: string;
  readonly value: string;
}

/**
 * Label and value rows as a semantic <dl>. `KeyValueList` is the console's
 * version; it pulls the kit Badge and its GSAP motion in for its empty-value
 * badge, about 55 kB gzipped this screen does not need.
 */
export function DetailsList({ rows }: { rows: readonly DetailRow[] }) {
  return (
    <DescriptionList className="w-full flex-col gap-4 pt-2">
      {rows.map((row) => (
        <View key={row.key} className="flex-col gap-0.5">
          <DescriptionTerm className="font-sans text-sm text-text-muted">{row.label}</DescriptionTerm>
          <DescriptionDetails className="font-sans text-base tabular-nums text-text">{row.value}</DescriptionDetails>
        </View>
      ))}
    </DescriptionList>
  );
}

/** A polite live note under the actions: restore results, manage fallbacks. */
export function LiveNote({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'danger' }) {
  return (
    <Text aria-live="polite" className={`font-sans text-base ${tone === 'danger' ? 'text-danger' : 'text-text-secondary'}`}>
      {children}
    </Text>
  );
}

/** The result of the last restore, if any. */
export function RestoreNote({ phase }: { phase: RestorePhase }) {
  if (phase === 'failed') return <LiveNote tone="danger">{copy.restore.failed}</LiveNote>;
  if (phase === 'restored' || phase === 'nothing_found') return <LiveNote>{phase === 'restored' ? copy.restore.restored : copy.restore.nothingFound}</LiveNote>;
  return null;
}

function FeatureList({ title, items, roomLimit }: { title: string; items: readonly { id: string; label: string }[]; roomLimit?: string }) {
  const state = useInstanceStore(() => ({ open: false }));
  const open = useStore(state, (value) => value.open);
  return (
    <Section aria-label={title} className="min-w-0 flex-1 gap-4 border-t border-border pt-4">
      <H3 className="my-0 font-display text-xl font-semibold text-text">{title}</H3>
      {roomLimit ? <P className="my-0 font-sans text-base text-text-secondary">{roomLimit}</P> : null}
      <Collapsible label={`${title} features`} isOpen={open} onOpenChange={(value) => state.setState({ open: value })}>
        <NativeSlot matchContents>
          <View role="list" className="gap-3 py-2">
            {items.map((item) => <Text key={item.id} role="listitem" className="font-sans text-base text-text">{item.label}</Text>)}
          </View>
        </NativeSlot>
      </Collapsible>
    </Section>
  );
}

export function PlanComparison({ plan = PLAN, lead }: { plan?: PlanConfig; lead?: string | null }) {
  const paidRooms = plan.features.find((item) => item.id === 'unlimited-rooms');
  const freeRooms = plan.freeFeatures.find((item) => item.id === 'one-room');
  return (
    <Section aria-labelledby="membership-compare" className="gap-6 border-t border-border pt-8">
      <H2 id="membership-compare" className="my-0 font-display text-2xl font-semibold text-text">{copy.compare.heading}</H2>
      {lead ? <P className="my-0 font-sans text-lg text-text">{lead}</P> : null}
      <View className="gap-6 md:flex-row md:gap-12">
        <FeatureList title={plan.name} roomLimit={paidRooms?.label} items={plan.features.filter((item) => item !== paidRooms)} />
        <FeatureList title={copy.compare.freeIntro} roomLimit={freeRooms?.label} items={plan.freeFeatures.filter((item) => item !== freeRooms)} />
      </View>
      <P className="my-0 font-sans text-base text-text-secondary">{copy.compare.commerceNote}</P>
    </Section>
  );
}

export function LegalLinks() {
  const origin = contentOrigin().replace(/\/$/, '');
  return (
    <View className="flex-row flex-wrap gap-x-6 gap-y-2">
      <Link href={origin + '/legal/terms'} className={`py-3 font-sans text-sm ${LINK_TEXT}`}>{copy.legal.terms}</Link>
      <Link href={origin + '/legal/privacy'} className={`py-3 font-sans text-sm ${LINK_TEXT}`}>{copy.legal.privacy}</Link>
    </View>
  );
}

export function PlanCard({ labelledBy, busy, children }: { labelledBy: string; busy?: boolean; children: ReactNode }) {
  const showroom = useBusinessModule('showroom');
  return (
    <Card aria-labelledby={labelledBy} aria-busy={busy} padded={false} className="w-full overflow-hidden">
      <View className="lg:flex-row">
        {showroom ? <View className="lg:w-1/2">
          <StorefrontSectionPhoto asset="products/arc-sofa-lifestyle" priority sizes="(min-width: 64rem) 48vw, 100vw"
            className="aspect-[2/1] w-full bg-surface-sunken lg:aspect-auto lg:min-h-80 lg:flex-1" />
        </View> : null}
        <View className="min-w-0 gap-5 p-5 md:p-8 lg:flex-1">{children}</View>
      </View>
    </Card>
  );
}
