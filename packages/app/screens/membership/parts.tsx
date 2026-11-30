'use client';
'use no memo';
// Out of the React Compiler: this renders a few times per visit, and its memo
// caches added about a quarter to this file in the iOS bundle, which is at its
// budget (docs/perf/budgets.json, ADR 0014).
import type { ReactNode } from 'react';
import { Linking } from 'react-native';
import { Link } from 'solito/link';
import { DescriptionDetails, DescriptionList, DescriptionTerm } from '@acme/ui/html';
import { H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { Check, Info, TriangleAlert } from '@acme/ui/icons';
import { STUDIO_PLUS, type BillingSurface, type PlanConfig } from '@acme/billing';
import type { EntitlementView, RestorePhase } from '@acme/entitlements';
import { membershipCopy as copy, type MembershipStoreKind } from '../../copy/membership';
import { BusySpinner } from './busy-spinner';

/**
 * Terms of use and privacy policy for the Studio+ purchase screens. Null until
 * legal publishes them; the screen then shows a marked placeholder. The App
 * Store requires both to work before submission (docs/billing/revenuecat.md).
 */
export const MEMBERSHIP_LEGAL: { readonly termsUrl: string | null; readonly privacyUrl: string | null } = {
  termsUrl: null,
  privacyUrl: null,
};

export const PLAN: PlanConfig = STUDIO_PLUS;

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const PRIMARY = `min-h-12 flex-row items-center justify-center gap-3 self-start bg-cta px-7 hover:opacity-90 disabled:opacity-50 ${FOCUS}`;
const SECONDARY = `min-h-12 flex-row items-center justify-center gap-3 self-start border border-border-strong px-6 hover:bg-surface-sunken disabled:opacity-50 ${FOCUS}`;
const QUIET = `min-h-11 justify-center self-start px-1 ${FOCUS}`;

export function storeKindForSurface(surface: BillingSurface | undefined): MembershipStoreKind {
  if (surface === 'app_store' || surface === 'play_store') return surface;
  return surface === 'web_billing' ? 'web' : 'other';
}

export function storeKindForView(view: EntitlementView, fallback: MembershipStoreKind): MembershipStoreKind {
  if (view.store === 'app_store' || view.store === 'play_store') return view.store;
  if (view.store === 'rc_billing' || view.store === 'stripe') return 'web';
  return view.store ? 'other' : fallback;
}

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
  const className = variant === 'primary' ? PRIMARY : variant === 'secondary' ? SECONDARY : QUIET;
  const text =
    variant === 'primary'
      ? 'font-sans text-base font-semibold text-on-cta'
      : variant === 'secondary'
        ? 'font-sans text-base font-semibold text-text'
        : 'font-sans text-base text-text underline';
  return (
    <Pressable role="button" aria-busy={busy} aria-disabled={disabled || busy} disabled={disabled || busy} onPress={onPress} className={className}>
      {busy ? <BusySpinner onCta={variant === 'primary'} /> : null}
      <Text className={text}>{busy && busyLabel ? busyLabel : label}</Text>
    </Pressable>
  );
}

export function ActionLink({ href, label, variant = 'primary' }: { href: string; label: string; variant?: 'primary' | 'secondary' }) {
  return (
    <Link href={href}>
      <View className={variant === 'primary' ? PRIMARY : SECONDARY}>
        <Text className={variant === 'primary' ? 'font-sans text-base font-semibold text-on-cta' : 'font-sans text-base font-semibold text-text'}>{label}</Text>
      </View>
    </Link>
  );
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

const NOTICE_TONE = {
  info: { root: 'border-info bg-surface-raised', icon: 'text-info', Icon: Info },
  success: { root: 'border-success bg-surface-raised', icon: 'text-success', Icon: Check },
  danger: { root: 'border-danger bg-surface-raised', icon: 'text-danger', Icon: TriangleAlert },
  neutral: { root: 'border-border bg-surface-sunken', icon: 'text-text-muted', Icon: Info },
} as const;

/**
 * The membership screens' notice: the same look and live-region rules as
 * `Banner` from @acme/ui, with fixed class strings. Banner builds its classes
 * with tailwind-variants and tailwind-merge (about 17 kB gzip on the web),
 * which no other shell route loads. `live="alert"` only for a notice that
 * appears in response to an action.
 */
export function Notice({
  tone,
  title,
  description,
  action,
  live = 'status',
}: {
  tone: keyof typeof NOTICE_TONE;
  title: string;
  description?: string;
  action?: ReactNode;
  live?: 'status' | 'alert';
}) {
  const t = NOTICE_TONE[tone];
  return (
    <View role={live} className={`w-full flex-row items-start gap-3 border-2 px-4 py-3 ${t.root}`}>
      <View aria-hidden className={`mt-0.5 shrink-0 ${t.icon}`}>
        <t.Icon size={18} />
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-display text-base leading-tight text-text">{title}</Text>
        {description ? <Text className="text-sm leading-snug text-text-secondary">{description}</Text> : null}
        {action ? <View className="mt-1 self-start">{action}</View> : null}
      </View>
    </View>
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
            <Text aria-hidden className="font-sans text-base text-accent">{marker}</Text>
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

export function LegalLinks() {
  const items = [
    { key: 'terms', label: copy.legal.terms, url: MEMBERSHIP_LEGAL.termsUrl },
    { key: 'privacy', label: copy.legal.privacy, url: MEMBERSHIP_LEGAL.privacyUrl },
  ];
  const placeholder = items.some((item) => !item.url);
  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1">
        {items.map((item) =>
          item.url ? (
            <Pressable key={item.key} role="link" onPress={() => void openExternal(item.url!)} className={QUIET}>
              <Text className="font-sans text-sm text-text underline">{item.label}</Text>
            </Pressable>
          ) : (
            <Text key={item.key} className="font-sans text-sm text-text-secondary">{item.label}</Text>
          ),
        )}
        {placeholder ? (
          <Text className="border border-border px-2 py-0.5 font-sans text-xs uppercase tracking-wide text-text-secondary">Placeholder</Text>
        ) : null}
      </View>
      {placeholder ? <Text className="font-sans text-sm text-text-muted">{copy.legal.placeholderNote}</Text> : null}
    </View>
  );
}
