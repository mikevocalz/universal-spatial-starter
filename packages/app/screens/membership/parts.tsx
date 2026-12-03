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
import { motifImage } from '@acme/assets/motif';
import { Button, Card, Image, type ImageProps } from '@acme/ui';
import { LINK_TEXT } from '@acme/ui/control-look';
import { DescriptionDetails, DescriptionList, DescriptionTerm } from '@acme/ui/html';
import { H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { STUDIO_PLUS, type BillingSurface, type PlanConfig } from '@acme/billing';
import type { EntitlementView, RestorePhase } from '@acme/entitlements';
import { membershipCopy as copy, type MembershipStoreKind } from '../../copy/membership';
import { RouteButton } from '../account/route-button';

/**
 * Terms of use and privacy policy for the Studio+ purchase screens. Null until
 * legal publishes them; web enrollment stays unavailable until both are real. The App
 * Store requires both to work before submission (docs/billing/revenuecat.md).
 */
export const MEMBERSHIP_LEGAL: { readonly termsUrl: string | null; readonly privacyUrl: string | null } = {
  termsUrl: null,
  privacyUrl: null,
};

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

function FeatureList({ title, items, marker }: { title: string; items: readonly { id: string; label: string }[]; marker: string }) {
  return (
    <View className="min-w-0 flex-1 gap-3">
      <Text role="heading" aria-level={3} className="font-sans text-sm font-semibold uppercase tracking-wide text-text-muted">
        {title}
      </Text>
      <View role="list" className="gap-2">
        {items.map((item) => (
          <View key={item.id} role="listitem" className="flex-row gap-3">
            <Text aria-hidden className="font-sans text-base text-text-muted">{marker}</Text>
            <Text className="min-w-0 flex-1 font-sans text-base text-text">{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Free and Studio+ side by side from the md breakpoint, stacked below it
 * (critique #2): a two-column table is too narrow on a phone.
 */
export function PlanComparison({ plan = PLAN, lead }: { plan?: PlanConfig; lead?: string | null }) {
  return (
    <Section aria-labelledby="membership-compare" className="gap-6 border-t border-border pt-8">
      <H2 id="membership-compare" className="my-0 font-display text-2xl font-semibold text-text">{copy.compare.heading}</H2>
      {lead ? <P className="my-0 font-sans text-lg text-text">{lead}</P> : null}
      <View className="gap-8 md:flex-row md:gap-12">
        <FeatureList title={copy.compare.plusIntro} items={plan.features} marker="+" />
        <FeatureList title={copy.compare.freeIntro} items={plan.freeFeatures} marker="·" />
      </View>
      <P className="my-0 font-sans text-base text-text-secondary">{copy.compare.commerceNote}</P>
    </Section>
  );
}

export const membershipLegalReady = Boolean(MEMBERSHIP_LEGAL.termsUrl && MEMBERSHIP_LEGAL.privacyUrl);

export function LegalLinks() {
  const items = [
    { key: 'terms', label: copy.legal.terms, url: MEMBERSHIP_LEGAL.termsUrl },
    { key: 'privacy', label: copy.legal.privacy, url: MEMBERSHIP_LEGAL.privacyUrl },
  ];
  return (
    <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1">
      {items.map(({ key, label, url }) => url ? (
        <Pressable key={key} role="link" onPress={() => void openExternal(url)} className="min-h-11 justify-center self-start rounded-xs px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <Text className={`font-sans text-sm ${LINK_TEXT}`}>{label}</Text>
        </Pressable>
      ) : null)}
    </View>
  );
}

const PLAN_ART = motifImage('studio-plus');

/**
 * The Studio+ plan card: a kit Card on the page surface, opening on the
 * Plainsawn `studio-plus` grain (decorative, one source per scheme), then the
 * plan's own content (name, price, the one action).
 */
export function PlanCard({ labelledBy, busy, children }: { labelledBy: string; busy?: boolean; children: ReactNode }) {
  return (
    <Card aria-labelledby={labelledBy} aria-busy={busy} padded={false} className="w-full max-w-content-measure overflow-hidden">
      {/* Computed geometry: the box keeps the art's own proportions. */}
      <View aria-hidden className="w-full border-b border-border" style={{ aspectRatio: PLAN_ART.width / PLAN_ART.height }}>
        <Image
          src={PLAN_ART.light as ImageProps['src']}
          darkSrc={PLAN_ART.dark as ImageProps['src']}
          alt=""
          unoptimized
          rounded={false}
          className="h-full w-full"
          sizes="(min-width: 48rem) 40rem, 100vw"
        />
      </View>
      <View className="gap-5 p-5 md:p-8">{children}</View>
    </Card>
  );
}
