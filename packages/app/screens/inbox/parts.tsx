'use client';
import { useEffect, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { AUTH_SCREENS } from '@acme/auth';
import { OptionPicker, useInstanceStore, useStore } from '@acme/ui';
import { H1 } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { fetchMyRole } from '../../inbox/api';
import type { Role } from '../../inbox/types';
import { AuthSection } from '../account/parts';
import { RouteButton } from '../account/route-button';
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
      <RouteButton href={AUTH_SCREENS.signIn} title={action} />
    </AuthSection>
  );
}

/**
 * A small single choice with every option on view: the kit OptionPicker
 * (one radiogroup with a legend, roving focus, the accent edge and a check
 * on the chosen option). `cards` lays the options out side by side.
 */
export function ChoiceGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: string; label: string; hint?: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <OptionPicker
      label={label}
      layout="cards"
      value={value}
      onValueChange={onChange}
      options={options.map((option) => ({ value: option.value, label: option.label, description: option.hint }))}
    />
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

/** "Today at 2:05 PM", "Tue, Dec 3 at 9:30 AM": short and in the reader's own time zone. */
export function formatWhen(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) return `Today at ${time}`;
  return `${date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })} at ${time}`;
}

/**
 * The signed-in person and their role. `role` is read from `users/me`, since
 * Better Auth's session does not carry it; it is `undefined` while loading
 * and when signed out. The server checks every role again.
 */
export function useInboxSession(): { signedIn: boolean; pending: boolean; role: Role | undefined } {
  const session = auth().useSession();
  const signedIn = session.user !== null;
  const store = useInstanceStore<{ role: Role | undefined }>(() => ({ role: undefined }));
  const role = useStore(store, (s) => s.role);
  useEffect(() => {
    const setRole = (value: Role | undefined) => store.setState({ role: value });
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
  }, [signedIn, store]);
  return { signedIn, pending: session.isPending, role };
}

/** Staff roles that answer conversations and run consultations. */
export const isAdvisor = (role: Role | undefined) => role === 'sales-rep' || role === 'designer' || role === 'admin';
