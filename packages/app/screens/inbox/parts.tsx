'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { AUTH_SCREENS } from '@acme/auth';
import { H1, Pressable, Text, View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { fetchMyRole } from '../../inbox/api';
import type { Role } from '../../inbox/types';
import { AuthSection } from '../account/parts';
import { StorefrontPage } from '../StorefrontPage';

/**
 * The frame the Inbox screens share: a centred column that scrolls. Native
 * shows the title in the stack header; web carries it as the page's h1 (the
 * split RootEmptyState and AuthPage use).
 */
export function InboxPage({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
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

/** What a signed-out visitor sees in place of an Inbox screen. */
export function SignedOutNotice({ id, heading, body, action }: { id: string; heading: string; body?: string; action: string }) {
  return (
    <AuthSection id={id} heading={heading} body={body}>
      <Link href={AUTH_SCREENS.signIn} className="self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <View className="min-h-12 justify-center bg-cta px-7">
          <Text className="font-sans text-base font-semibold text-on-cta">{action}</Text>
        </View>
      </Link>
    </AuthSection>
  );
}

/**
 * One option of a small single choice, drawn as a pressable chip that
 * reports its state to screen readers (`aria-checked` inside a radiogroup).
 */
export function ChoiceChip({ label, hint, selected, onPress }: { label: string; hint?: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      onPress={onPress}
      className={`min-h-12 justify-center gap-0.5 border-2 px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
        selected ? 'border-text bg-surface-raised' : 'border-border bg-bg'
      }`}
    >
      <Text className="font-sans text-base font-semibold text-text">{label}</Text>
      {hint ? <Text className="font-sans text-sm text-text-muted">{hint}</Text> : null}
    </Pressable>
  );
}

/** A row of {@link ChoiceChip}s, labelled as one group. */
export function ChoiceGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="font-sans text-sm font-semibold text-text">{label}</Text>
      <View role="radiogroup" aria-label={label} className="flex-row flex-wrap gap-3">
        {children}
      </View>
    </View>
  );
}

/** Money in the quote's currency. Medusa v2 amounts are in the main unit already. */
export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency.toUpperCase()}`;
  }
}

/** "Today 14:05", "Tue 3 Dec 09:30": short and in the reader's own time zone. */
export function formatWhen(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) return `Today ${time}`;
  return `${date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })} ${time}`;
}

/**
 * The signed-in person and their role. `role` is read from `users/me`, since
 * Better Auth's session does not carry it; it is `undefined` while loading
 * and when signed out. The server checks every role again.
 */
export function useInboxSession(): { signedIn: boolean; pending: boolean; role: Role | undefined } {
  const session = auth().useSession();
  const signedIn = session.user !== null;
  const [role, setRole] = useState<Role | undefined>();
  useEffect(() => {
    if (!signedIn) {
      setRole(undefined);
      return;
    }
    let live = true;
    fetchMyRole()
      .then((value) => live && setRole(value))
      .catch(() => live && setRole(undefined));
    return () => {
      live = false;
    };
  }, [signedIn]);
  return { signedIn, pending: session.isPending, role };
}

/** Staff roles that answer conversations and run consultations. */
export const isAdvisor = (role: Role | undefined) => role === 'sales-rep' || role === 'designer' || role === 'admin';
