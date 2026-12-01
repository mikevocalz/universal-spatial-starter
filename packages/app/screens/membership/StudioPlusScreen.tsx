'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { STUDIO_PLUS } from '@acme/billing';
import { useEntitlement, useEntitlementsStore, useMembership } from '@acme/entitlements/react';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { BentoSectionView } from '../../content/BentoSection';
import { fetchPage } from '../../content/load';
import { fetchPlanBenefits } from '../../content/membership-plan';
import { contentOrigin } from '../../content/origin';
import { routeBento } from '../../content/RouteBento';
import { useLoad } from '../../content/use-load';
import { membershipCopy } from '../../copy/membership';
import { studioPlusCopy as copy } from '../../copy/studio-plus';
import { entryPath } from '../../navigation/registry';
import { ActionLink } from './parts';

/** The Payload plan record the benefits come from (packages/payload/src/entitlements/plans.ts). */
const PLAN_SLUG = 'studio-plus';

function RetryLine({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <View className="flex-row flex-wrap items-center gap-4">
      <Text role="status" className="font-sans text-base text-text-muted">{text}</Text>
      <Pressable role="button" onPress={onRetry} className="min-h-11 justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <Text className="font-sans text-base font-semibold text-text underline">{copy.retry}</Text>
      </Pressable>
    </View>
  );
}

/**
 * The Studio+ landing (drawer, Design services). The opening statement and
 * B7 come from the Payload page "studio-plus", the benefits from the
 * `membership-plans` record, and the price from the RevenueCat offering's
 * annual package (`priceString`, never computed). Buying happens on
 * /account/membership/plans; this page links there.
 */
export function StudioPlusScreen() {
  const surface = Platform.OS === 'web' ? 'web' : 'app';
  const page = useLoad(undefined, () => fetchPage(contentOrigin(), 'studio-plus', surface));
  const plan = useLoad(undefined, () => fetchPlanBenefits(contentOrigin(), PLAN_SLUG));

  const view = useEntitlement(STUDIO_PLUS.entitlementId);
  const billingStatus = useMembership((s) => s.billingStatus);
  const capabilities = useMembership((s) => s.capabilities);
  const offering = useMembership((s) => s.offering);
  const offeringPhase = useMembership((s) => s.offeringPhase);
  const { loadOffering } = useEntitlementsStore().getState();
  useEffect(() => {
    void loadOffering();
    // Once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unconfigured = billingStatus === 'unconfigured' || billingStatus === 'error' || capabilities?.surface === 'none';
  const annual = STUDIO_PLUS.packages.find((p) => p.period === 'P1Y');
  const price = annual ? offering?.packages.find((p) => p.id === annual.id && p.period === annual.period)?.priceString ?? null : null;
  const pricePending = offeringPhase === 'idle' || offeringPhase === 'loading';

  const pageView = page.load.state === 'ready' ? page.load.value : null;
  const hero = pageView?.hero ?? null;
  const bento = pageView ? routeBento(pageView) : null;
  const planName = plan.load.state === 'ready' ? plan.load.value.name : STUDIO_PLUS.name;

  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="w-full max-w-content-wide gap-10 self-center px-4 pb-24 pt-8 md:px-10">
      <View className="max-w-content-measure gap-4">
        {Platform.OS === 'web' || hero ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{hero?.heading ?? copy.title}</H1> : null}
        <P className="my-0 font-sans text-lg leading-relaxed text-text-muted">{hero?.body || membershipCopy.planTagline}</P>
      </View>

      {page.load.state === 'loading' ? <View aria-busy className="h-96 w-full bg-surface-sunken" /> : null}
      {page.load.state === 'error' ? <RetryLine text={copy.benefitsFailed} onRetry={page.retry} /> : null}
      {bento ? <BentoSectionView section={bento} /> : null}

      <Section aria-labelledby="studio-plus-plan" className="max-w-content-measure gap-4 border-t border-border pt-8">
        <Text className="font-sans text-sm font-semibold uppercase tracking-wide text-text-muted">{copy.planHeading}</Text>
        <H2 id="studio-plus-plan" className="my-0 font-display text-3xl font-semibold text-text">{planName}</H2>
        {view.active ? (
          <>
            <P className="my-0 font-sans text-lg text-text-secondary">{copy.memberNote}</P>
            <ActionLink href={entryPath('account-membership')} label={copy.manage} variant="secondary" />
          </>
        ) : unconfigured ? (
          <P className="my-0 font-sans text-lg text-text-secondary">{membershipCopy.unconfigured.body}</P>
        ) : (
          <>
            <View className="gap-1">
              <Text aria-live="polite" className="font-display text-4xl tabular-nums lining-nums text-text">
                {price ?? (pricePending ? membershipCopy.priceLoading : planName)}
                {price ? <Text className="font-sans text-lg text-text-secondary">{` ${membershipCopy.annualPeriod}`}</Text> : null}
              </Text>
              <Text className="font-sans text-base text-text-secondary">{price ? copy.annualOnly : pricePending ? '' : membershipCopy.priceUnavailable}</Text>
            </View>
            <ActionLink href={entryPath('account-membership-plans')} label={copy.seePlan} />
          </>
        )}
      </Section>

      <Section aria-labelledby="studio-plus-benefits" aria-busy={plan.load.state === 'loading'} className="max-w-content-measure gap-4 border-t border-border pt-8">
        <H2 id="studio-plus-benefits" className="my-0 font-display text-2xl font-semibold text-text">{copy.benefitsHeading}</H2>
        {plan.load.state === 'ready' ? (
          <View role="list" className="gap-2">
            {plan.load.value.features.map((feature) => (
              <View role="listitem" key={feature} className="flex-row gap-3 border-b border-border py-2">
                <Text aria-hidden className="font-sans text-base text-text-muted">+</Text>
                <Text className="flex-1 font-sans text-base text-text">{feature}</Text>
              </View>
            ))}
          </View>
        ) : plan.load.state === 'loading' ? (
          <View className="gap-2">
            <View className="h-6 w-64 bg-surface-sunken" />
            <View className="h-6 w-56 bg-surface-sunken" />
          </View>
        ) : plan.load.state === 'error' ? (
          <RetryLine text={copy.benefitsFailed} onRetry={plan.retry} />
        ) : null}
      </Section>
    </StorefrontPage>
  );
}
