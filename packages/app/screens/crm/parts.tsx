'use client';
import { useEffect, type ReactNode } from 'react';
import { useInstanceStore, useStore } from '@acme/ui';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { fetchMe } from '../../crm/api';
import { opensCrm } from '../../crm/model';

export type CrmAccess = 'checking' | 'signed-out' | 'staff' | 'not-staff' | 'failed';

/**
 * Who is looking at a CRM screen. `staff` when `users/me` names a role that
 * opens customer records. This only picks what to show; every CRM endpoint
 * checks the role and the advisor assignment again.
 */
export function useCrmAccess(): { access: CrmAccess; retry: () => void } {
  const session = auth().useSession();
  const userId = session.user?.id ?? null;
  const store = useInstanceStore<{ role: CrmAccess; forUser: string | null; attempt: number }>(() => ({ role: 'checking', forUser: null, attempt: 0 }));
  const { role, forUser, attempt } = useStore(store);
  useEffect(() => {
    store.setState({ role: 'checking', forUser: userId });
    if (userId === null) return;
    let live = true;
    fetchMe()
      .then((me) => live && store.setState({ role: opensCrm(me?.role) ? 'staff' : 'not-staff' }))
      .catch(() => live && store.setState({ role: 'failed' }));
    return () => {
      live = false;
    };
  }, [userId, store, attempt]);
  const retry = () => store.setState((s) => ({ attempt: s.attempt + 1 }));
  if (session.isPending) return { access: 'checking', retry };
  if (userId === null) return { access: 'signed-out', retry };
  // A stale role must not keep the previous account's mounted record or
  // directory visible even for the render before the effect runs.
  return { access: forUser === userId ? role : 'checking', retry };
}

/** A titled block on the customer record: an h2 and what is under it. */
export function RecordSection({ id, heading, children }: { id: string; heading: string; children: ReactNode }) {
  const headingId = `${id}-heading`;
  return (
    <Section aria-labelledby={headingId} className="gap-3 border-t border-border pt-6">
      <H2 id={headingId} className="my-0 font-display text-xl font-semibold text-text">
        {heading}
      </H2>
      {children}
    </Section>
  );
}

/** One line in a history list: what it is on the left, when or how much on the right. */
export function HistoryRow({ title, detail, meta }: { title: string; detail?: string; meta?: string }) {
  return (
    <View role="listitem" className="flex-row items-baseline justify-between gap-4 border-b border-border py-3">
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-sans text-base font-semibold text-text">{title}</Text>
        {detail ? <Text className="font-sans text-sm text-text-muted">{detail}</Text> : null}
      </View>
      {meta ? <Text className="shrink-0 font-sans text-sm tabular-nums text-text-muted">{meta}</Text> : null}
    </View>
  );
}

export function Muted({ children }: { children: string }) {
  return <P className="my-0 font-sans text-base text-text-muted">{children}</P>;
}

/** Snake-case statuses from Medusa and Payload, read aloud as words. */
export const words = (value: string | null | undefined) => (value ? value.replace(/_/g, ' ') : '');
