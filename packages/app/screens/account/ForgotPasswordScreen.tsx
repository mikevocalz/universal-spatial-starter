'use client';
import { useRef } from 'react';
import { AUTH_SCREENS, appURL } from '@acme/auth';
import { Banner, ErrorMessage, TextField, useInstanceStore, useStore } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { auth, authOrigin } from '../../account/auth-client';
import { authErrorMessage, forgotPasswordCopy } from '../../copy/account';
import { emailFieldError } from './form-checks';
import { ActionButton, AuthPage, AuthSection, LiveStatus, TextLink, type FieldHandle } from './parts';

type ForgotForm = { email: string; fieldError: string | undefined; formError: string | undefined; sentTo: string | undefined; busy: boolean };

/**
 * "Forgot your password?". The sent state reads the same whether or not the
 * address has an account. Only a request that never arrived, or a rate
 * limit, shows an error, because then no mail was sent.
 */
export function ForgotPasswordScreen() {
  const form = useInstanceStore<ForgotForm>(() => ({ email: '', fieldError: undefined, formError: undefined, sentTo: undefined, busy: false }));
  const { email, fieldError, formError, sentTo, busy } = useStore(form);
  const setEmail = (value: string) => form.setState({ email: value });
  const setFieldError = (value: string | undefined) => form.setState({ fieldError: value });
  const setFormError = (value: string | undefined) => form.setState({ formError: value });
  const setSentTo = (value: string | undefined) => form.setState({ sentTo: value });
  const setBusy = (value: boolean) => form.setState({ busy: value });
  const emailRef = useRef<FieldHandle>(null);

  const onSubmit = async () => {
    if (busy) return;
    const problem = emailFieldError(email);
    setFieldError(problem);
    setFormError(undefined);
    if (problem) {
      emailRef.current?.focus();
      return;
    }
    setBusy(true);
    const address = email.trim();
    const result = await auth().requestPasswordReset(address, appURL(authOrigin(), AUTH_SCREENS.resetPassword));
    setBusy(false);
    if (result.ok || (result.error.code !== 'NETWORK' && result.error.status !== 429)) setSentTo(address);
    else setFormError(authErrorMessage(result.error));
  };

  return (
    <AuthPage title={forgotPasswordCopy.title}>
      {/* One section whose live region stays mounted, so the sent message is announced. */}
      <AuthSection lead id="forgot-password" heading={sentTo ? forgotPasswordCopy.sentHeading : forgotPasswordCopy.heading} body={sentTo ? undefined : forgotPasswordCopy.body}>
        <LiveStatus>{sentTo ? <Banner tone="success" title={forgotPasswordCopy.sentBody(sentTo)} /> : null}</LiveStatus>
        {sentTo ? null : (
          <View className="gap-5">
            <TextField
              ref={emailRef}
              surface="raised"
              label={forgotPasswordCopy.emailLabel}
              value={email}
              onChangeText={setEmail}
              error={fieldError}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="send"
              onSubmitEditing={() => void onSubmit()}
            />
            <ErrorMessage message={formError} />
            <ActionButton title={busy ? forgotPasswordCopy.submitting : forgotPasswordCopy.submit} fullWidth loading={busy} onPress={() => void onSubmit()} />
          </View>
        )}
        <TextLink href={AUTH_SCREENS.signIn}>{forgotPasswordCopy.backToSignIn}</TextLink>
      </AuthSection>
    </AuthPage>
  );
}
