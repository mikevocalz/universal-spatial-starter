'use client';
import { authContinuation, withContinuation } from '../../account/room-return';
import { useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'solito/navigation';
import { AUTH_SCREENS } from '@acme/auth';
import { ErrorMessage, TextField, useInstanceStore, useStore } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { useLeaveToAccount } from '../../account/leave-to-account';
import { localizedSignInError, signInLanguageCopy, signupFieldCopy } from '../../copy/account-localized';
import type { WebLanguage } from '../../copy/web-language';
import { emailFieldProblem } from './form-checks';
import { ActionButton, AuthPage, AuthSection, TextLink, focusFirstInvalid, type FieldHandle } from './parts';

type SignInForm = { email: string; password: string; errors: { email?: string; password?: string; form?: string }; busy: boolean };

/**
 * Email and password sign-in. Field checks run on submit, not on every
 * keystroke; a failed sign-in never says whether the address has an account.
 * An unconfirmed address goes to the check-your-email screen, which can
 * resend the link.
 */
export function SignInScreen({ language = 'en' }: { language?: WebLanguage } = {}) {
  const copy = signInLanguageCopy(language);
  const fields = signupFieldCopy(language);
  const router = useRouter();
  const from = authContinuation(useSearchParams()?.get('from'));
  const session = auth().useSession();
  const form = useInstanceStore<SignInForm>(() => ({ email: '', password: '', errors: {}, busy: false }));
  const { email, password, errors, busy } = useStore(form);
  const setEmail = (value: string) => form.setState({ email: value });
  const setPassword = (value: string) => form.setState({ password: value });
  const setErrors = (value: SignInForm['errors']) => form.setState({ errors: value });
  const setBusy = (value: boolean) => form.setState({ busy: value });

  const emailRef = useRef<FieldHandle>(null);
  const passwordRef = useRef<FieldHandle>(null);
  const signedIn = session.user !== null;

  const leave = useLeaveToAccount();
  // The one way out once signed in, whether by this form, another tab or a
  // passkey: native returns to the Account tab root, web replaces the URL.
  useEffect(() => {
    if (signedIn) leave();
  }, [signedIn, leave]);

  const onSubmit = async () => {
    if (busy) return;
    const emailProblem = emailFieldProblem(email);
    const next = { email: emailProblem ? fields[emailProblem] : undefined, password: password === '' ? fields.passwordRequired : undefined };
    setErrors(next);
    if (focusFirstInvalid([[next.email, emailRef], [next.password, passwordRef]])) return;
    setBusy(true);
    const result = await auth().signIn({ method: 'email', email: email.trim(), password });
    setBusy(false);
    // Success: the session updates and the effect above leaves the screen.
    if (result.ok) return;
    if (result.error.code === 'EMAIL_NOT_VERIFIED') {
      router.push(withContinuation(`${AUTH_SCREENS.verifyEmail}?email=${encodeURIComponent(email.trim())}`, from));
      return;
    }
    setErrors({ form: localizedSignInError(result.error, language) });
  };

  // Signed in, the effect above is already leaving; the form (and its h1) would only flash under the account page.
  if (signedIn) return null;

  return (
    <AuthPage title={copy.title} signIn>
      <AuthSection lead id="sign-in" heading={copy.heading}>
        <View className="gap-5">
          <TextField
            ref={emailRef}
            surface="raised"
            label={copy.emailLabel}
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
          />
          <TextField
            ref={passwordRef}
            surface="raised"
            label={copy.passwordLabel}
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry
            textContentType="password"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
          <ErrorMessage message={errors.form} />
          <ActionButton title={busy ? copy.submitting : copy.submit} fullWidth loading={busy} onPress={() => void onSubmit()} />
        </View>
        <TextLink href={AUTH_SCREENS.forgotPassword}>{copy.forgot}</TextLink>
        <TextLink href={withContinuation(AUTH_SCREENS.signUp, from)} prefix={copy.noAccount}>
          {copy.createAccount}
        </TextLink>
        <TextLink href={AUTH_SCREENS.account}>{copy.otherWays}</TextLink>
      </AuthSection>
    </AuthPage>
  );
}
