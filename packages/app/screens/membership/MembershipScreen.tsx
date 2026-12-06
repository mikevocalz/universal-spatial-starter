'use client';
'use no memo';
// Out of the React Compiler: this renders a few times per visit, and its memo
// caches added about a quarter to this file in the iOS bundle, which is at its
// budget (docs/perf/budgets.json, ADR 0014).
import { atelierDemo } from '../../storefront/demo-mode';
import { Banner, useInstanceStore, useStore } from '@acme/ui';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { StorefrontSectionPage } from '../StorefrontSectionPage';
import type { EntitlementView } from '@acme/entitlements';
import { useEntitlementAccess, useEntitlementsStore, useMembership } from '@acme/entitlements/react';
import { formatMembershipDate, membershipCopy as copy } from '../../copy/membership';
import { entryPath } from '../../navigation/registry';
import { useMembershipSignIn } from '../../providers/membership';
import { ActionButton, ActionLink, DetailsList, LiveNote, PLAN, RestoreNote, type DetailRow, PlanComparison, openExternal, storeKindForSurface, storeKindForView } from './parts';

const date = (ms: number | null) => (ms === null ? null : formatMembershipDate(ms));

function statusText(view: EntitlementView): { heading: string; body: string | null } {
  const until = date(view.expiresAt) ?? '';
  switch (view.state) {
    case 'active':
      if (atelierDemo && view.isSandbox && !view.store) return { heading: 'Your demo Studio+ membership is active', body: view.expiresAt ? 'Access ends on ' + until + '. No renewal or charge.' : null };
      if (view.store === 'promotional') return { heading: copy.gift.heading, body: copy.gift.body };
      return { heading: copy.status.active.heading, body: view.expiresAt ? copy.status.active.renews(until) : null };
    case 'grace_period':
      return { heading: copy.status.grace_period.heading, body: copy.status.grace_period.body(until) };
    case 'billing_issue':
      return { heading: copy.status.billing_issue.heading, body: copy.status.billing_issue.body };
    case 'cancelled_active_until':
      return { heading: copy.status.cancelled_active_until.heading, body: copy.status.cancelled_active_until.body(until) };
    case 'expired':
      return { heading: copy.status.expired.heading, body: copy.status.expired.body(date(view.expiresAt)) };
    case 'none':
      return { heading: copy.status.none.heading, body: copy.status.none.body };
  }
}

function details(view: EntitlementView): DetailRow[] {
  const rows: DetailRow[] = [{ key: 'plan', label: copy.details.plan, value: PLAN.name }];
  if (view.store) rows.push({ key: 'store', label: view.store === 'promotional' ? copy.gift.access : copy.details.billed, value: copy.details.stores[view.store] ?? copy.details.stores.other ?? '' });
  if (view.expiresAt !== null) {
    const label =
      view.state === 'expired' || view.state === 'billing_issue' ? copy.details.ended : (view.state === 'active' || view.state === 'grace_period') && view.willRenew ? copy.details.renews : copy.details.ends;
    rows.push({ key: 'date', label, value: formatMembershipDate(view.expiresAt) });
  }
  if (view.isSandbox) rows.push({ key: 'env', label: copy.details.environment, value: copy.details.environmentSandbox });
  return rows;
}

/**
 * You → Membership. What the customer has, what it costs them next, and one
 * way to act on it. Every value here is advisory; the backend enforces.
 */
export function MembershipScreen() {
  const { view, access } = useEntitlementAccess(PLAN.entitlementId);
  const billingStatus = useMembership((s) => s.billingStatus);
  const capabilities = useMembership((s) => s.capabilities);
  const serverPhase = useMembership((s) => s.serverPhase);
  const signedIn = useMembership((s) => s.signedIn);
  const restorePhase = useMembership((s) => s.restorePhase);
  // Actions never change, so they are read once rather than subscribed to.
  const { restore, manage, refreshServer } = useEntitlementsStore().getState();
  const signIn = useMembershipSignIn();
  const local = useInstanceStore<{ manageNote: string | null; managing: boolean }>(() => ({ manageNote: null, managing: false }));
  const manageNote = useStore(local, (s) => s.manageNote);
  const managing = useStore(local, (s) => s.managing);
  const setManageNote = (note: string | null) => local.setState({ manageNote: note });
  const setManaging = (value: boolean) => local.setState({ managing: value });

  const surface = capabilities?.surface;
  const headset = surface === 'xr_account_only';
  const billingUnavailable = billingStatus === 'unconfigured' || billingStatus === 'error' || surface === 'none';
  const unconfigured = !atelierDemo && billingUnavailable && view.state === 'none';
  const checking = view.source === 'none' && (billingStatus === 'configuring' || serverPhase === 'loading');
  const member = view.state !== 'none' && view.state !== 'expired';
  const canManage = view.store !== 'promotional' && !headset && !billingUnavailable && (capabilities?.customerCenter || capabilities?.customerInfo);
  const storeKind = storeKindForView(view, storeKindForSurface(surface));
  const { heading, body } = statusText(view);

  const onManage = async () => {
    setManaging(true);
    setManageNote(null);
    const outcome = await manage();
    if (outcome.kind === 'url') await openExternal(outcome.url).catch(() => setManageNote(copy.manage.noManageUrl(storeKind)));
    if (outcome.kind === 'none') setManageNote(copy.manage.noManageUrl(storeKind));
    setManaging(false);
  };

  const manageLabel = surface === 'web_billing' ? copy.actions.manageWeb : copy.actions.manage;
  const plansHref = entryPath('account-membership-plans');

  return (
    <StorefrontSectionPage title={copy.title} wide>

      {view.state === 'billing_issue' || view.state === 'grace_period' ? (
        <Banner
          tone={view.state === 'billing_issue' ? 'danger' : 'info'}
          title={copy.status[view.state].bannerTitle}
          description={body ?? undefined}
          action={canManage ? <ActionButton variant="secondary" label={copy.status[view.state].action} busy={managing} onPress={() => void onManage()} /> : undefined}
        />
      ) : null}

      <Section aria-labelledby="membership-status" aria-busy={checking} className="max-w-content-measure gap-4 border-t border-border pt-8">
        <Text className="font-sans text-sm font-semibold uppercase tracking-wide text-text-muted">{PLAN.name}</Text>
        <H2 id="membership-status" className="my-0 font-display text-3xl font-semibold text-text">
          {unconfigured ? copy.unconfigured.heading : checking ? copy.title : heading}
        </H2>
        {unconfigured ? (
          <>
            <P className="my-0 font-sans text-lg text-text-secondary">{signedIn ? copy.unconfigured.memberBody : copy.unconfigured.body}</P>
            {!signedIn ? signIn ? <ActionButton label={copy.signedOut.action} onPress={signIn} /> : <ActionLink href={entryPath('sign-in') + '?from=membership'} label={copy.signedOut.action} /> : null}
            <ActionLink href={entryPath('account-membership-plans')} label={copy.actions.seePlans} variant="secondary" />
          </>
        ) : checking ? (
          <LiveNote>{copy.details.checking}</LiveNote>
        ) : (
          <>
            {body && view.state !== 'billing_issue' && view.state !== 'grace_period' ? <P className="my-0 font-sans text-lg text-text-secondary">{body}</P> : null}
            {headset ? <P className="my-0 font-sans text-lg text-text-secondary">{member ? copy.headset.memberBody : copy.headset.body}</P> : null}
            {member && !signedIn && !headset ? <P className="my-0 font-sans text-base text-text-secondary">{copy.anonymousMember}</P> : null}
            {access === 'verifying' && signedIn ? <LiveNote>{copy.details.verifying}</LiveNote> : null}
          </>
        )}

        {!unconfigured && !checking && view.state !== 'none' ? <DetailsList rows={details(view)} /> : null}

        {!unconfigured && !checking ? (
          <View className="flex-row flex-wrap items-center gap-4 pt-2">
            {view.active ? <ActionLink href={entryPath('spaces')} label={copy.actions.openStudio} /> : null}
            {!member && !headset && (atelierDemo || capabilities?.purchase) ? (
              <ActionLink href={plansHref} label={view.state === 'expired' ? copy.status.expired.action : copy.actions.seePlans} />
            ) : null}
            {view.state === 'cancelled_active_until' && canManage ? (
              <ActionButton label={copy.status.cancelled_active_until.action} busy={managing} onPress={() => void onManage()} />
            ) : null}
            {member && view.state === 'active' && canManage ? (
              <ActionButton variant="secondary" label={manageLabel} busy={managing} onPress={() => void onManage()} />
            ) : null}
            {capabilities?.restore && signedIn ? (
              <ActionButton variant="quiet" label={copy.actions.restore} busy={restorePhase === 'restoring'} busyLabel={copy.restore.restoring} onPress={() => void restore()} />
            ) : null}
            {!signedIn ? (
              signIn ? <ActionButton variant="quiet" label={copy.signedOut.action} onPress={signIn} /> : <ActionLink href={entryPath('sign-in') + '?from=membership'} label={copy.signedOut.action} variant="secondary" />
            ) : null}
            {serverPhase === 'error' ? <ActionButton variant="quiet" label={copy.actions.tryAgain} onPress={() => void refreshServer()} /> : null}
          </View>
        ) : null}

        <RestoreNote phase={restorePhase} />
        {manageNote ? <LiveNote>{manageNote}</LiveNote> : null}
        {serverPhase === 'error' ? <LiveNote>{copy.loadError.body}</LiveNote> : null}
      </Section>

      {!member && !unconfigured && !checking ? <PlanComparison /> : null}
    </StorefrontSectionPage>
  );
}
