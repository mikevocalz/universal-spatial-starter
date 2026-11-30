'use client';
import { lazy, Suspense, useEffect } from 'react';
import { Platform } from 'react-native';
import { H1, H2, P, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import type { BillingErrorCode } from '@acme/billing';
import { useEntitlement, useEntitlementsStore, useMembership } from '@acme/entitlements/react';
import { membershipCopy as copy } from '../../copy/membership';
import { entryPath } from '../../navigation/registry';
import { useMembershipSignIn } from '../../providers/membership';
import { ActionButton, ActionLink, LegalLinks, LiveNote, membershipLegalReady, Notice, PLAN, PlanComparison, RestoreNote, storeKindForSurface } from './parts';

function failureCopy(code: BillingErrorCode | null): string {
  const f = copy.purchase.failed;
  switch (code) {
    case 'network':
    case 'not_allowed':
    case 'already_owned':
    case 'receipt_in_use':
    case 'payment_pending':
    case 'store_problem':
      return f[code];
    default:
      return f.generic;
  }
}

// The confirmation motion (Kinetrell, GSAP on the web) loads only when a purchase is confirmed.
const Confirmed = lazy(() => import('./MembershipConfirmed').then((m) => ({ default: m.MembershipConfirmed })));

/**
 * The Studio+ plans screen: the contextual paywall on every surface without a
 * native RevenueCat paywall (web, headsets) and the comparison everywhere.
 * The price is the store's localized string; nothing here computes one.
 */
export function MembershipPlansScreen() {
  const view = useEntitlement(PLAN.entitlementId);
  const billingStatus = useMembership((s) => s.billingStatus);
  const capabilities = useMembership((s) => s.capabilities);
  const offering = useMembership((s) => s.offering);
  const offeringPhase = useMembership((s) => s.offeringPhase);
  const signedIn = useMembership((s) => s.signedIn);
  const purchasePhase = useMembership((s) => s.purchasePhase);
  const purchaseError = useMembership((s) => s.purchaseError);
  const restorePhase = useMembership((s) => s.restorePhase);
  const paywallContext = useMembership((s) => s.paywallContext);
  // Actions never change, so they are read once rather than subscribed to.
  const { loadOffering, purchase, restore, refreshServer, reportPaywallViewed, resetPurchase } = useEntitlementsStore().getState();
  const signIn = useMembershipSignIn();

  useEffect(() => {
    void loadOffering();
    reportPaywallViewed(paywallContext?.source ?? 'membership');
    return () => resetPurchase();
    // Once per visit; the context is read at open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const surface = capabilities?.surface;
  const headset = surface === 'xr_account_only';
  const unconfigured = billingStatus === 'unconfigured' || billingStatus === 'error' || surface === 'none';
  const annual = PLAN.packages.find((p) => p.period === 'P1Y');
  const pkg = annual ? offering?.packages.find((p) => p.id === annual.id && p.period === annual.period) ?? null : null;
  const price = pkg?.priceString ?? null;
  const feature = PLAN.features.find((f) => f.id === paywallContext?.featureId);
  const busy = purchasePhase === 'purchasing' || purchasePhase === 'confirming';
  const enrollmentAvailable = Platform.OS !== 'web' || membershipLegalReady;
  const canBuy = enrollmentAvailable && !!capabilities?.purchase && offeringPhase === 'ready' && !!pkg && !view.active;
  // Paid but not yet confirmed by the server. Shown whatever the SDK's hint says,
  // so an active-looking CustomerInfo never hides the wait or its retry.
  const verifyingNotice =
    purchasePhase === 'verifying' ? (
      <Notice
        tone="info"
        title={copy.purchase.verifying.heading}
        description={copy.purchase.verifying.body}
        live="alert"
        action={<ActionButton variant="secondary" label={copy.actions.checkAgain} onPress={() => void refreshServer()} />}
      />
    ) : null;

  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="w-full max-w-content-wide gap-10 self-center px-4 pb-24 pt-8 md:px-10">
      {Platform.OS === 'web' ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{PLAN.name}</H1> : null}

      {purchasePhase === 'confirmed' ? (
        <Suspense fallback={<LiveNote>{copy.purchase.confirmed.heading}</LiveNote>}>
          <Confirmed />
        </Suspense>
      ) : (
        <Section aria-labelledby="membership-plan" aria-busy={busy} className="max-w-content-measure gap-5 border-t border-border pt-8">
          {feature ? <Text className="font-sans text-base text-text-secondary">{copy.paywallFeatureLead(feature.label)}</Text> : null}
          <H2 id="membership-plan" className="my-0 font-display text-3xl font-semibold text-text">{copy.planTagline}</H2>

          {view.active || view.state === 'billing_issue' ? (
            <>
              {verifyingNotice ?? <P className="my-0 font-sans text-lg text-text-secondary">{view.active ? copy.status.active.heading : copy.status.billing_issue.heading}</P>}
              <ActionLink href={entryPath('account-membership')} label={copy.actions.backToMembership} variant="secondary" />
            </>
          ) : unconfigured ? (
            <Notice tone="neutral" title={copy.unconfigured.heading} description={copy.unconfigured.body} />
          ) : headset ? (
            <Notice tone="neutral" title={copy.headset.heading} description={copy.headset.body} />
          ) : (
            <>
              <View className="gap-1">
                <Text aria-live="polite" className="font-display text-4xl tabular-nums lining-nums text-text">
                  {price ?? (offeringPhase === 'loading' || offeringPhase === 'idle' ? copy.priceLoading : copy.planName)}
                  {price ? <Text className="font-sans text-lg text-text-secondary">{` ${copy.annualPeriod}`}</Text> : null}
                </Text>
                <Text className="font-sans text-base text-text-secondary">{price ? copy.annualOnly : offeringPhase === 'loading' || offeringPhase === 'idle' ? '' : copy.priceUnavailable}</Text>
              </View>

              {!enrollmentAvailable ? (
                <P className="my-0 font-sans text-base text-text-secondary">{copy.legal.enrollmentUnavailable}</P>
              ) : signedIn ? (
                <>
                  <ActionButton
                    label={price ? copy.actions.join(price) : copy.actions.joinNoPrice}
                    busy={busy}
                    busyLabel={purchasePhase === 'confirming' ? copy.purchase.confirming : copy.purchase.purchasing}
                    disabled={!canBuy}
                    onPress={() => pkg && void purchase(pkg.id)}
                  />
                  <Text className="font-sans text-sm leading-relaxed text-text-secondary">{copy.disclosure(price, storeKindForSurface(surface))}</Text>
                </>
              ) : (
                // Every purchase belongs to an ATELIER account (ADR 0014): signed out, sign-in takes the Join button's place.
                <View className="gap-2 border-l-2 border-accent pl-4">
                  <Text className="font-sans text-base font-semibold text-text">{copy.signedOut.heading}</Text>
                  <Text className="font-sans text-base text-text-secondary">{copy.signedOut.body}</Text>
                  {signIn ? (
                    <ActionButton label={copy.signedOut.action} onPress={signIn} />
                  ) : (
                    <ActionLink href={entryPath('sign-in')} label={copy.signedOut.action} />
                  )}
                </View>
              )}

              {verifyingNotice}
              {purchasePhase === 'pending' ? <Notice tone="info" title={copy.purchase.pending.heading} description={copy.purchase.pending.body} live="alert" /> : null}
              {purchasePhase === 'cancelled' ? <LiveNote>{copy.purchase.cancelled}</LiveNote> : null}
              {purchasePhase === 'failed' ? <Notice tone="danger" title={copy.purchase.failed.heading} description={failureCopy(purchaseError)} live="alert" /> : null}
              {offeringPhase === 'error' ? (
                <Notice tone="neutral" title={copy.loadError.heading} description={copy.loadError.body} action={<ActionButton variant="secondary" label={copy.loadError.action} onPress={() => void loadOffering()} />} />
              ) : null}
            </>
          )}

          <View className="flex-row flex-wrap items-center gap-4">
            {capabilities?.restore && signedIn ? (
              <ActionButton variant="quiet" label={copy.actions.restore} busy={restorePhase === 'restoring'} busyLabel={copy.restore.restoring} onPress={() => void restore()} />
            ) : null}
            {surface === 'web_billing' && !signedIn ? <Text className="font-sans text-sm text-text-secondary">{copy.restore.webNote}</Text> : null}
            {capabilities?.restore && !signedIn ? <Text className="font-sans text-sm text-text-secondary">{copy.restore.signedOutNote}</Text> : null}
          </View>
          <RestoreNote phase={restorePhase} />

          <LegalLinks />
        </Section>
      )}

      <PlanComparison />
    </StorefrontPage>
  );
}
