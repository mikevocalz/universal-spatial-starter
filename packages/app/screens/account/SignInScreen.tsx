'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'solito/navigation';
import { AUTH_SCREENS } from '@acme/auth';
import { ErrorMessage, TextField } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { authErrorMessage, fieldCopy, signInCopy } from '../../copy/account';
import { emailFieldError } from './form-checks';
import { ActionButton, AuthPage, AuthSection, TextLink } from './parts';

/**
 * Email and password sign-in. Field checks run on submit, not on every
 * keystroke; a failed sign-in never says whether the address has an account.
 * An unconfirmed address goes to the check-your-email screen, which can
 * resend the link.
 */
export function SignInScreen() {
  const router = useRouter();
  const session = auth().useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  // Already signed in (another tab, or a passkey from the account tab): this screen has nothing to do.
  useEffect(() => {
    if (session.user) router.replace(AUTH_SCREENS.account);
  }, [session.user, router]);

  const onSubmit = async () => {
    if (busy) return;
    const next = { email: emailFieldError(email), password: password === '' ? fieldCopy.passwordRequired : undefined };
    setErrors(next);
    if (next.email || next.password) return;
    setBusy(true);
    const result = await auth().signIn({ method: 'email', email: email.trim(), password });
    setBusy(false);
    if (result.ok) {
      router.replace(AUTH_SCREENS.account);
      return;
    }
    if (result.error.code === 'EMAIL_NOT_VERIFIED') {
      router.push(`${AUTH_SCREENS.verifyEmail}?email=${encodeURIComponent(email.trim())}`);
      return;
    }
    setErrors({ form: authErrorMessage(result.error) });
  };

  return (
    <AuthPage title={signInCopy.title}>
      <AuthSection id="sign-in" heading={signInCopy.heading}>
        <View className="gap-5">
          <TextField
            surface="raised"
            label={signInCopy.emailLabel}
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
            surface="raised"
            label={signInCopy.passwordLabel}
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
          <ActionButton title={busy ? signInCopy.submitting : signInCopy.submit} fullWidth loading={busy} onPress={() => void onSubmit()} />
        </View>
        <TextLink href={AUTH_SCREENS.forgotPassword}>{signInCopy.forgot}</TextLink>
        <TextLink href={AUTH_SCREENS.signUp} prefix={signInCopy.noAccount}>
          {signInCopy.createAccount}
        </TextLink>
        <TextLink href={AUTH_SCREENS.account}>{signInCopy.otherWays}</TextLink>
      </AuthSection>
    </AuthPage>
  );
}
