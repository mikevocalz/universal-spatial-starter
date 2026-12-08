'use client';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useSearchParams } from 'solito/navigation';
import { AUTH_SCREENS, PASSWORD_MIN_LENGTH } from '@acme/auth';
import { Banner, ErrorMessage, TextField, useInstanceStore, useStore } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { authErrorCopy, authErrorMessage, resetPasswordCopy } from '../../copy/account';
import { newPasswordFieldError } from './form-checks';
import { ActionButton, AuthPage, AuthSection, TextLink, focusFirstInvalid, type FieldHandle } from './parts';

type ResetForm = { token: string; password: string; confirm: string; errors: { password?: string; confirm?: string; form?: string }; busy: boolean; done: boolean };

/**
 * Where the reset mail lands: Better Auth redirects here with `?token=`, or
 * with `?error=INVALID_TOKEN` when the link is stale. Without a usable token
 * the screen says so and offers a new link instead of a form that cannot work.
 */
export function ResetPasswordScreen() {
  const params = useSearchParams();
  const tokenParam = params?.get('token') ?? '';
  const linkError = params?.get('error');
  // Web: read the token once, then take it out of the address bar and history,
  // so it does not linger in the URL or leave in a Referer.
  const form = useInstanceStore<ResetForm>(() => ({ token: tokenParam, password: '', confirm: '', errors: {}, busy: false, done: false }));
  const { password, confirm, errors, busy, done } = useStore(form);
  const storedToken = useStore(form, (s) => s.token);
  // The address bar loses the token below; the store keeps the last one it carried.
  const token = tokenParam !== '' ? tokenParam : storedToken;
  useEffect(() => {
    if (tokenParam !== '') form.setState({ token: tokenParam });
  }, [form, tokenParam]);
  useEffect(() => {
    if (Platform.OS !== 'web' || tokenParam === '' || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.delete('token');
    window.history.replaceState(window.history.state, '', url.toString());
  }, [tokenParam]);
  const setPassword = (value: string) => form.setState({ password: value });
  const setConfirm = (value: string) => form.setState({ confirm: value });
  const setErrors = (value: ResetForm['errors']) => form.setState({ errors: value });
  const setBusy = (value: boolean) => form.setState({ busy: value });
  const setDone = (value: boolean) => form.setState({ done: value });
  const passwordRef = useRef<FieldHandle>(null);
  const confirmRef = useRef<FieldHandle>(null);

  const onSubmit = async () => {
    if (busy) return;
    const next = { password: newPasswordFieldError(password), confirm: confirm !== password ? resetPasswordCopy.mismatch : undefined };
    setErrors(next);
    if (focusFirstInvalid([[next.password, passwordRef], [next.confirm, confirmRef]])) return;
    setBusy(true);
    const result = await auth().resetPassword(password, token);
    setBusy(false);
    if (result.ok) setDone(true);
    else setErrors({ form: authErrorMessage(result.error) });
  };

  if (done) {
    return (
      <AuthPage title={resetPasswordCopy.title}>
        <AuthSection lead id="reset-password-done" heading={resetPasswordCopy.doneHeading} body={resetPasswordCopy.doneBody}>
          <TextLink href={AUTH_SCREENS.signIn}>{resetPasswordCopy.signIn}</TextLink>
        </AuthSection>
      </AuthPage>
    );
  }

  if (token === '' || linkError) {
    return (
      <AuthPage title={resetPasswordCopy.title}>
        <AuthSection lead id="reset-password-invalid" heading={resetPasswordCopy.heading}>
          <Banner tone="info" title={linkError ? (authErrorCopy.INVALID_TOKEN ?? resetPasswordCopy.missingToken) : resetPasswordCopy.missingToken} />
          <TextLink href={AUTH_SCREENS.forgotPassword}>{resetPasswordCopy.requestAgain}</TextLink>
        </AuthSection>
      </AuthPage>
    );
  }

  return (
    <AuthPage title={resetPasswordCopy.title}>
      <AuthSection lead id="reset-password" heading={resetPasswordCopy.heading}>
        <View className="gap-5">
          <TextField
            ref={passwordRef}
            surface="raised"
            label={resetPasswordCopy.passwordLabel}
            hint={resetPasswordCopy.passwordHint(PASSWORD_MIN_LENGTH)}
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry
            textContentType="newPassword"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
          />
          <TextField
            ref={confirmRef}
            surface="raised"
            label={resetPasswordCopy.confirmLabel}
            value={confirm}
            onChangeText={setConfirm}
            error={errors.confirm}
            secureTextEntry
            textContentType="newPassword"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
          <ErrorMessage message={errors.form} />
          <ActionButton title={busy ? resetPasswordCopy.submitting : resetPasswordCopy.submit} fullWidth loading={busy} onPress={() => void onSubmit()} />
        </View>
        {errors.form ? <TextLink href={AUTH_SCREENS.forgotPassword}>{resetPasswordCopy.requestAgain}</TextLink> : null}
      </AuthSection>
    </AuthPage>
  );
}
