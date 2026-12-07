'use client';
import { authContinuation, withContinuation, webReturnPath } from '../../account/room-return';
import { useSearchParams } from 'solito/navigation';
import { AUTH_SCREENS, appURL, type AuthError } from '@acme/auth';
import { Banner, ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { auth, authOrigin } from '../../account/auth-client';
import { authErrorMessage, verifyEmailCopy } from '../../copy/account';
import { ActionButton, AuthPage, AuthSection, LiveStatus, TextLink } from './parts';

/** After sign-up, or a sign-in refused for an unconfirmed address: where the link went, and a way to send it again. */
export function VerifyEmailScreen() {
  const params = useSearchParams();
  const from = authContinuation(params?.get('from'));
  const email = params?.get('email')?.trim() ?? '';
  const store = useInstanceStore<{ state: 'idle' | 'sending' | 'sent' | AuthError }>(() => ({ state: 'idle' }));
  const state = useStore(store, (s) => s.state);
  const setState = (value: 'idle' | 'sending' | 'sent' | AuthError) => store.setState({ state: value });

  const onResend = async () => {
    setState('sending');
    const result = await auth().resendVerification(email, appURL(authOrigin(), webReturnPath(from), { verified: '1' }));
    setState(result.ok ? 'sent' : result.error);
  };

  return (
    <AuthPage title={verifyEmailCopy.title}>
      <AuthSection lead id="verify-email" heading={verifyEmailCopy.heading} body={email === '' ? verifyEmailCopy.bodyNoEmail : verifyEmailCopy.body(email)}>
        <LiveStatus>{state === 'sent' ? <Banner tone="success" title={verifyEmailCopy.resent} /> : null}</LiveStatus>
        <ErrorMessage message={typeof state === 'object' ? authErrorMessage(state) : undefined} />
        <View className="gap-3">
          {email === '' ? null : (
            <View className="self-start">
              <ActionButton look="secondary" title={verifyEmailCopy.resend} loading={state === 'sending'} disabled={state === 'sent'} onPress={() => void onResend()} />
            </View>
          )}
          <TextLink href={withContinuation(AUTH_SCREENS.signIn, from)}>{verifyEmailCopy.signIn}</TextLink>
          <TextLink href={withContinuation(AUTH_SCREENS.signUp, from)}>{verifyEmailCopy.wrongAddress}</TextLink>
        </View>
      </AuthSection>
    </AuthPage>
  );
}
