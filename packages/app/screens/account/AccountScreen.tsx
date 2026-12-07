'use client';
'use no memo';
import { Suspense, lazy, useCallback, useEffect, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { useSensitiveScreen } from '@acme/analytics/client';
import { StorefrontSectionPhoto } from '../StorefrontSectionPhoto';
import { semantic } from '@acme/theme';
import { ChevronRight, KeyRound, Mail } from '@acme/ui/icons';
import { Link } from 'solito/link';
import { useRouter, useSearchParams } from 'solito/navigation';
import { AUTH_SCREENS, appURL, type AuthError, type SessionUser } from '@acme/auth';
import { AppleMark, AuthProviderButton, Avatar, Banner, ErrorMessage, GoogleMark, KeyboardAwareScroll, useInstanceStore, useStore } from '@acme/ui';
import { H1, H2, P, Section, Text, View } from '@acme/ui/tw';
import { auth, authOrigin, isPasskeySupported } from '../../account/auth-client';
import { isSocialProviderSupported, startSocialSignIn } from '../../account/social-sign-in';
import type { SocialSignInProvider } from '../../account/social-sign-in.types';
import { accountCopy, authErrorMessage } from '../../copy/account';
import type { WebLanguage } from '../../copy/web-language';
import { membershipEntryCopy } from '../../copy/membership-entry';
import { useBusinessModule } from '../../business/modules-context';
import { entryLabel, entryPath } from '../../navigation/registry';
import { useEffectiveScheme } from '../../providers/effective-scheme';
import { ActionButton, AuthSection, LiveStatus, SessionSkeleton, TextLink } from './parts';
import { ProfilePhone } from './ProfilePhone';
import { StorefrontPage } from '../StorefrontPage';

// Loads the Medusa session client only once someone is signed in.
const NotificationPreferencesSection = lazy(() => import('./NotificationPreferences').then((m) => ({ default: m.NotificationPreferencesSection })));
// A customer's marketing choices, or for staff the link to customer records; read from Payload once signed in.
const AccountCrmSection = lazy(() => import('../crm/AccountCrm').then((m) => ({ default: m.AccountCrmSection })));
const RewardsSection = lazy(() => import('./Rewards').then((m) => ({ default: m.RewardsSection })));
const BusinessPurchasesSection = lazy(() => import('./BusinessPurchases').then((m) => ({ default: m.BusinessPurchasesSection })));

/**
 * The Account tab. Signed out it is the sign-in chooser (passkey, Apple,
 * Google, email); signed in it shows who is signed in, email confirmation,
 * passkey enrolment and sign out. One primary action per state: the first
 * sign-in method, or "Add a passkey" once signed in without one.
 *
 * Structure references (Mobbin, structure only, pulled 2026-11-29): Thumbtack
 * and Wolt stack one full-width button per method with email last; Mesh and
 * ClassPass put a single "create account" text link under the methods.
 */
export function AccountScreen({ profilePhoneLanguage = 'en' }: { profilePhoneLanguage?: WebLanguage } = {}) {
  useSensitiveScreen(true);
  const session = auth().useSession();
  const user = session.isPending ? null : session.user;

  const content = session.isPending ? (
    <SessionSkeleton label={accountCopy.loading} />
  ) : user ? (
    <Profile user={user} profilePhoneLanguage={profilePhoneLanguage} showOrders={Platform.OS !== 'web'} />
  ) : session.error ? (
    <Banner tone="danger" live="alert" title={accountCopy.sessionFailedTitle} description={accountCopy.sessionFailedBody}
      action={<ActionButton title={accountCopy.retry} onPress={session.refetch} />} />
  ) : <SignedOut />;

  if (Platform.OS === 'web') return <WebAccount user={user}>{content}</WebAccount>;

  return (
    <KeyboardAwareScroll className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled"
      contentContainerClassName="w-full max-w-content-wide gap-8 self-center px-4 pb-24 pt-4 md:gap-12 md:px-10 md:pt-8">
      <View className="overflow-hidden rounded-media border border-border bg-surface-raised md:flex-row">
        <View className="relative h-36 overflow-hidden bg-surface-sunken md:h-auto md:min-h-80 md:w-1/2">
          <StorefrontSectionPhoto asset="heroes/showroom-hero" priority rounded={false}
            sizes="(min-width: 48rem) 50vw, 100vw" className="absolute inset-0" />
        </View>
        <View className="min-w-0 justify-center p-5 md:flex-1 md:p-8 lg:p-12">{content}</View>
      </View>
      <View className="gap-8 md:flex-row md:items-start md:gap-12">
        <View className={user ? 'min-w-0 md:w-1/3' : 'w-full'}>
          <AccountRows />
        </View>
        {user ? <View className="min-w-0 gap-8 md:flex-1"><AccountSettings user={user} /></View> : null}
      </View>
    </KeyboardAwareScroll>
  );
}

function WebAccount({ user, children }: { user: SessionUser | null; children: ReactNode }) {
  return (
    <StorefrontPage className="bg-bg"
      contentContainerClassName="mx-auto w-full max-w-content-wide gap-8 px-4 pb-20 pt-8 md:gap-12 md:px-10 md:pt-12">
      <H1 className="my-0 font-display text-5xl font-bold leading-none tracking-tight text-text md:text-7xl">{accountCopy.title}</H1>
      {user ? (
        <View className="grid min-w-0 gap-10 border-t border-border pt-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16 lg:pt-8">
          <View className="min-w-0 gap-8">
            <View className="min-w-0">
              <View className="relative h-32 overflow-hidden bg-atelier-walnut md:h-40">
                <StorefrontSectionPhoto asset="products/arc-sofa-lifestyle" priority rounded={false}
                  sizes="(min-width: 64rem) 34vw, 100vw" className="absolute inset-0" />
              </View>
              <View className="z-10 -mt-6 mr-4 min-w-0 border border-border bg-surface-raised p-4 md:mr-8 md:p-6">
                {children}
              </View>
            </View>
            <AccountRows />
          </View>
          <View className="min-w-0 gap-10">
            <AccountOrderLinks />
            <Section aria-labelledby="account-settings" className="min-w-0 gap-6">
              <H2 id="account-settings" className="my-0 font-display text-2xl font-semibold text-text md:text-3xl">{accountCopy.settingsHeading}</H2>
              <AccountSettings user={user} />
            </Section>
          </View>
        </View>
      ) : (
        <>
          <View className="grid min-w-0 gap-0 border-y border-border md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <View className="relative h-40 min-w-0 overflow-hidden bg-atelier-walnut md:h-full md:min-h-96">
              <StorefrontSectionPhoto asset="heroes/showroom-hero" priority rounded={false}
                sizes="(min-width: 48rem) 58vw, 100vw" className="absolute inset-0" />
            </View>
            <View className="min-w-0 justify-center bg-surface-raised px-4 py-6 sm:px-8 md:px-8 md:py-10 lg:px-12">
              <View className="w-full max-w-content-measure gap-5 self-center">{children}</View>
            </View>
          </View>
          <View className="w-full max-w-content-measure"><AccountRows /></View>
        </>
      )}
    </StorefrontPage>
  );
}

function AccountOrderLinks() {
  const tracking = useBusinessModule('delivery-tracking');
  const returns = useBusinessModule('returns');
  return (
    <Section aria-labelledby="account-orders" className="min-w-0 gap-3">
      <H2 id="account-orders" className="my-0 font-display text-3xl font-semibold leading-tight text-text md:text-4xl">{accountCopy.ordersHeading}</H2>
      <View className="border-b border-border">
        <AccountRow href={entryPath('orders')} label={entryLabel('orders')} note={accountCopy.ordersRowNote} />
        {tracking ? <AccountRow href={entryPath('order-tracking')} label={entryLabel('order-tracking')} note={accountCopy.trackingRowNote} /> : null}
        {returns ? <AccountRow href={entryPath('returns')} label={entryLabel('returns')} note={accountCopy.returnsRowNote} /> : null}
      </View>
    </Section>
  );
}

function AccountRow({ href, label, note }: { href: string; label: string; note: string }) {
  return (
    <Link href={href}>
      <View className="min-h-16 flex-row items-center gap-4 border-t border-border py-4 hover:bg-surface-sunken in-focus-visible:outline-2 in-focus-visible:-outline-offset-2 in-focus-visible:outline-focus">
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-display text-lg font-semibold text-text">{label}</Text>
          <Text className="font-sans text-sm text-text-muted">{note}</Text>
        </View>
        <ChevronRight size={18} aria-hidden className="text-text-muted" />
      </View>
    </Link>
  );
}

function AccountRows() {
  const membership = useBusinessModule('membership');
  return (
    <Section aria-labelledby="account-links" className="gap-3">
      <H2 id="account-links" className="my-0 font-display text-2xl font-semibold text-text">{accountCopy.linksHeading}</H2>
      <View className="border-b border-border">
        {membership ? <AccountRow href={entryPath('account-membership')} label={membershipEntryCopy.rowLabel} note={membershipEntryCopy.planName} /> : null}
        <AccountRow href={entryPath('account-privacy')} label={accountCopy.privacyRow} note={accountCopy.privacyRowNote} />
      </View>
    </Section>
  );
}

type Busy = 'passkey' | SocialSignInProvider | null;

function SignedOut() {
  const params = useSearchParams();
  // Web: the provider round trip lands here with ?error=<code> when it fails.
  const returnedWithError = params?.get('error') != null;
  const store = useInstanceStore<{ busy: Busy; error: string | undefined }>(() => ({
    busy: null,
    error: returnedWithError ? accountCopy.providerFailed : undefined,
  }));
  const busy = useStore(store, (s) => s.busy);
  const error = useStore(store, (s) => s.error);
  const setBusy = useCallback((value: Busy) => store.setState({ busy: value }), [store]);
  const setError = useCallback((value: string | undefined) => store.setState({ error: value }), [store]);
  const passkey = isPasskeySupported();
  // The Apple face is the inverse of the page (bg-text), so its mark takes the page colour.
  const scheme = useEffectiveScheme();

  const onPasskey = useCallback(async () => {
    setBusy('passkey');
    setError(undefined);
    const result = await auth().signIn({ method: 'passkey' });
    setBusy(null);
    if (!result.ok && result.error.code !== 'CANCELLED') setError(authErrorMessage(result.error));
  }, [setBusy, setError]);

  const onSocial = useCallback(async (provider: SocialSignInProvider) => {
    setBusy(provider);
    setError(undefined);
    const origin = authOrigin();
    const outcome = await startSocialSignIn(provider, {
      returnURL: appURL(origin, AUTH_SCREENS.account),
      errorURL: appURL(origin, AUTH_SCREENS.account),
    });
    // `redirecting`: the page is leaving; keep the busy state so nothing else can be pressed.
    if (outcome.kind === 'redirecting') return;
    setBusy(null);
    if (outcome.kind === 'failed') setError(outcome.error ? authErrorMessage(outcome.error) : accountCopy.providerFailed);
  }, [setBusy, setError]);

  return (
    <AuthSection lead id="account-sign-in" heading={accountCopy.signedOutHeading} body={accountCopy.signedOutBody}>
      <ErrorMessage message={error} />
      <View className="gap-3">
        <AuthProviderButton
          provider="passkey"
          intent="sign-in"
          label={accountCopy.passkey}
          icon={<KeyRound size={18} className="text-text" />}
          supported={passkey}
          loading={busy === 'passkey'}
          disabled={busy !== null}
          onPress={() => void onPasskey()}
        />
        <AuthProviderButton
          provider="apple"
          intent="sign-in"
          label={accountCopy.apple}
          icon={<AppleMark color={semantic.bg[scheme]} />}
          supported={isSocialProviderSupported('apple')}
          loading={busy === 'apple'}
          disabled={busy !== null}
          onPress={() => void onSocial('apple')}
        />
        <AuthProviderButton
          provider="google"
          intent="sign-in"
          label={accountCopy.google}
          icon={<GoogleMark />}
          supported={isSocialProviderSupported('google')}
          loading={busy === 'google'}
          disabled={busy !== null}
          onPress={() => void onSocial('google')}
        />
        <EmailLink disabled={busy !== null} />
      </View>
      <TextLink href={AUTH_SCREENS.signUp} prefix={accountCopy.noAccount}>
        {accountCopy.createAccount}
      </TextLink>
    </AuthSection>
  );
}

/** Email goes to its own screen, so its button navigates instead of signing in here. */
function EmailLink({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  return (
    <AuthProviderButton
      provider="email"
      intent="sign-in"
      label={accountCopy.email}
      icon={<Mail size={18} className="text-text" />}
      disabled={disabled}
      onPress={() => router.push(AUTH_SCREENS.signIn)}
    />
  );
}

function Profile({ user, showOrders, profilePhoneLanguage }: { user: SessionUser; showOrders: boolean; profilePhoneLanguage: WebLanguage }) {
  const params = useSearchParams();
  const justVerified = params?.get('verified') === '1' && user.emailVerified;
  return (
    <Section aria-labelledby="account-profile-heading" className="gap-4">
      <View className="flex-row items-center gap-4">
        <Avatar name={user.name.trim() || user.email} size="md" />
        <H2 id="account-profile-heading" className="my-0 min-w-0 flex-1 wrap-anywhere font-display text-3xl font-bold leading-tight text-text md:text-4xl">
          {accountCopy.signedInHeading(user.name)}
        </H2>
      </View>
      <View className="gap-1 border-t border-border pt-4">
        <Text className="font-sans text-sm text-text-muted">{accountCopy.signedInAs}</Text>
        <Text selectable className="wrap-anywhere font-sans text-lg text-text">{user.email}</Text>
        {user.emailVerified ? <Text className="font-sans text-sm text-text-muted">{accountCopy.verifiedLabel}</Text> : null}
      </View>
      <ProfilePhone key={user.id} language={profilePhoneLanguage} />
      <LiveStatus>{justVerified ? <Banner tone="success" title={accountCopy.verifiedBanner} /> : null}</LiveStatus>
      {user.emailVerified ? null : <UnverifiedNotice email={user.email} />}
      {showOrders ? <TextLink href={entryPath('orders')}>{entryLabel('orders')}</TextLink> : null}
    </Section>
  );
}

function AccountSettings({ user }: { user: SessionUser }) {
  return (
    <>
      <PasskeySection />
      <Suspense fallback={null}>
        <NotificationPreferencesSection />
      </Suspense>
      <Suspense fallback={null}>
        <AccountCrmSection key={user.id} />
        <RewardsSection />
      </Suspense>
      <Suspense fallback={null}>
        <BusinessPurchasesSection key={user.id} />
      </Suspense>
      <SignOutSection />
    </>
  );
}

function UnverifiedNotice({ email }: { email: string }) {
  const store = useInstanceStore<{ state: 'idle' | 'sending' | 'sent' | AuthError }>(() => ({ state: 'idle' }));
  const state = useStore(store, (s) => s.state);
  const setState = (value: 'idle' | 'sending' | 'sent' | AuthError) => store.setState({ state: value });
  const onResend = async () => {
    setState('sending');
    const result = await auth().resendVerification(email, appURL(authOrigin(), AUTH_SCREENS.account, { verified: '1' }));
    setState(result.ok ? 'sent' : result.error);
  };
  return (
    <View className="gap-3">
      <Banner
        tone="neutral"
        title={accountCopy.unverifiedTitle}
        description={accountCopy.unverifiedBody(email)}
        action={
          // Stays mounted after sending (aria-disabled), so keyboard focus is not lost.
          <ActionButton look="secondary" title={accountCopy.resendVerification} loading={state === 'sending'} disabled={state === 'sent'} onPress={() => void onResend()} />
        }
      />
      <LiveStatus>{state === 'sent' ? <Banner tone="success" title={accountCopy.resent} /> : null}</LiveStatus>
      <ErrorMessage message={typeof state === 'object' ? authErrorMessage(state) : undefined} />
    </View>
  );
}

type PasskeyList = { kind: 'loading' } | { kind: 'ready'; count: number } | { kind: 'unreadable' };

function PasskeySection() {
  const supported = isPasskeySupported();
  // `version` is bumped after an enrolment so the count is read again.
  const store = useInstanceStore<{ list: PasskeyList; adding: boolean; added: boolean; error: string | undefined; version: number }>(() => ({
    list: { kind: 'loading' },
    adding: false,
    added: false,
    error: undefined,
    version: 0,
  }));
  const { list, adding, added, error, version } = useStore(store);
  const setAdding = (value: boolean) => store.setState({ adding: value });
  const setAdded = (value: boolean) => store.setState({ added: value });
  const setError = (value: string | undefined) => store.setState({ error: value });

  useEffect(() => {
    let live = true;
    void auth()
      .listPasskeys()
      .then((result) => {
        if (live) store.setState({ list: result.ok ? { kind: 'ready', count: result.data.length } : { kind: 'unreadable' } });
      });
    return () => {
      live = false;
    };
  }, [store, version]);

  const onAdd = async () => {
    setAdding(true);
    setError(undefined);
    setAdded(false);
    const result = await auth().addPasskey();
    setAdding(false);
    if (result.ok) {
      setAdded(true);
      store.setState((s) => ({ version: s.version + 1 }));
    } else if (result.error.code !== 'CANCELLED') {
      setError(authErrorMessage(result.error));
    }
  };

  const status =
    list.kind === 'loading' ? null : list.kind === 'unreadable' ? accountCopy.passkeysUnreadable : list.count === 0 ? accountCopy.passkeysNone : accountCopy.passkeysCount(list.count);
  const hasOne = list.kind === 'ready' && list.count > 0;

  return (
    <AuthSection id="account-passkeys" heading={accountCopy.passkeysHeading} body={accountCopy.passkeysBody}>
      <LiveStatus>
        {status ? <Text className="font-sans text-base text-text">{status}</Text> : null}
        {added ? <Banner tone="success" title={accountCopy.passkeyAdded} /> : null}
      </LiveStatus>
      <ErrorMessage message={error} />
      {supported ? (
        <View className="self-start">
          {/* The screen's primary action while the account has no passkey; a quieter button once it has one. */}
          <ActionButton title={accountCopy.addPasskey} look={hasOne ? 'secondary' : 'primary'} loading={adding} onPress={() => void onAdd()} />
        </View>
      ) : (
        <P className="my-0 font-sans text-base text-text-muted">{accountCopy.passkeyUnsupported}</P>
      )}
    </AuthSection>
  );
}

function SignOutSection() {
  const store = useInstanceStore<{ busy: boolean; error: string | undefined }>(() => ({ busy: false, error: undefined }));
  const busy = useStore(store, (s) => s.busy);
  const error = useStore(store, (s) => s.error);
  const setBusy = (value: boolean) => store.setState({ busy: value });
  const setError = (value: string | undefined) => store.setState({ error: value });
  const onSignOut = async () => {
    setBusy(true);
    setError(undefined);
    const result = await auth().signOut();
    setBusy(false);
    if (!result.ok) setError(authErrorMessage(result.error));
  };
  return (
    <AuthSection id="account-sign-out" heading={accountCopy.signOut} body={accountCopy.signOutBody}>
      <ErrorMessage message={error} />
      <View className="self-start">
        <ActionButton look="secondary" title={busy ? accountCopy.signingOut : accountCopy.signOut} loading={busy} onPress={() => void onSignOut()} />
      </View>
    </AuthSection>
  );
}
