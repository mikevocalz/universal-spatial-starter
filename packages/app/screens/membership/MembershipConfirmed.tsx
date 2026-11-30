'use client';
// Out of the React Compiler: it renders a few times per visit and the iOS
// bundle is at its budget (docs/perf/budgets.json, ADR 0014).
'use no memo';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { membershipCopy as copy } from '../../copy/membership';
import { entryPath } from '../../navigation/registry';
import { ConfirmationReveal, ConfirmationTarget } from './ConfirmationReveal';
import { ActionLink } from './parts';

/** The one orchestrated moment in membership: shown once the server confirms Studio+. */
export function MembershipConfirmed() {
  return (
    <ConfirmationReveal>
      <Section aria-labelledby="membership-confirmed" className="max-w-content-measure gap-4 border-t border-border pt-8">
        <ConfirmationTarget target="mark">
          <Text aria-hidden className="font-display text-5xl text-accent">+</Text>
        </ConfirmationTarget>
        <ConfirmationTarget target="heading">
          <View role="status" className="gap-3">
            <H2 id="membership-confirmed" className="my-0 font-display text-3xl font-semibold text-text">{copy.purchase.confirmed.heading}</H2>
            <P className="my-0 font-sans text-lg text-text-secondary">{copy.purchase.confirmed.body}</P>
          </View>
        </ConfirmationTarget>
        <ConfirmationTarget target="next">
          <ActionLink href={entryPath('account-membership')} label={copy.actions.backToMembership} />
        </ConfirmationTarget>
      </Section>
    </ConfirmationReveal>
  );
}
