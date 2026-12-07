'use client';
import { authContinuation, withContinuation, webReturnPath } from '../../account/room-return';
import { useRef } from 'react';
import { useRouter, useSearchParams } from 'solito/navigation';
import { AUTH_SCREENS, PASSWORD_MIN_LENGTH, appURL } from '@acme/auth';
import { ErrorMessage, TextField, useInstanceStore, useStore } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { auth, authOrigin } from '../../account/auth-client';
import { authErrorMessage, fieldCopy, signUpCopy } from '../../copy/account';
import { emailFieldError, newPasswordFieldError } from './form-checks';
import { ActionButton, AuthPage, AuthSection, TextLink, focusFirstInvalid, type FieldHandle } from './parts';

type SignUpForm = { name: string; email: string; phone: string; password: string; errors: { name?: string; email?: string; password?: string; form?: string }; busy: boolean };

/**
 * Email sign-up: name, address, password. The verification link returns to
 * the account tab on the website with `?verified=1`, which shows a quiet
 * confirmation there.
 */
export function SignUpScreen() {
  const router = useRouter();
  const from = authContinuation(useSearchParams()?.get('from'));
  const form = useInstanceStore<SignUpForm>(() => ({ name: '', email: '', phone: '', password: '', errors: {}, busy: false }));
  const { name, email, phone, password, errors, busy } = useStore(form);
  const setName = (value: string) => form.setState({ name: value });
  const setEmail = (value: string) => form.setState({ email: value });
  const setPassword = (value: string) => form.setState({ password: value });
  const setErrors = (value: SignUpForm['errors']) => form.setState({ errors: value });
  const setBusy = (value: boolean) => form.setState({ busy: value });
  const nameRef = useRef<FieldHandle>(null);
  const emailRef = useRef<FieldHandle>(null);
  const passwordRef = useRef<FieldHandle>(null);

  const onSubmit = async () => {
    if (busy) return;
    const next = {
      name: name.trim() === '' ? fieldCopy.nameRequired : undefined,
      email: emailFieldError(email),
      password: newPasswordFieldError(password),
    };
    setErrors(next);
    if (focusFirstInvalid([[next.name, nameRef], [next.email, emailRef], [next.password, passwordRef]])) return;
    setBusy(true);
    const address = email.trim();
    const result = await auth().signUp({
      name: name.trim(),
      email: address,
      password,
      ...(phone.trim() === '' ? {} : { profilePhone: phone.trim() }),
      callbackURL: appURL(authOrigin(), webReturnPath(from), { verified: '1' }),
    });
    setBusy(false);
    if (result.ok) {
      router.replace(withContinuation(`${AUTH_SCREENS.verifyEmail}?email=${encodeURIComponent(address)}`, from));
      return;
    }
    setErrors({ form: result.error.code === 'INVALID_PROFILE_PHONE'
      ? 'Enter a 10-digit U.S. or Canadian number, or use + with an international country code.'
      : authErrorMessage(result.error) });
  };

  return (
    <AuthPage title={signUpCopy.title}>
      <AuthSection lead id="sign-up" heading={signUpCopy.heading} body={signUpCopy.body}>
        <View className="gap-5">
          <TextField
            ref={nameRef}
            surface="raised"
            label={signUpCopy.nameLabel}
            hint={signUpCopy.nameHint}
            value={name}
            onChangeText={setName}
            error={errors.name}
            textContentType="name"
            autoCapitalize="words"
            returnKeyType="next"
          />
          <TextField
            ref={emailRef}
            surface="raised"
            label={signUpCopy.emailLabel}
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
            label="Phone number (optional)"
            hint="Private to your profile. Use + and the country code outside the U.S. and Canada."
            value={phone}
            onChangeText={(value) => form.setState({ phone: value })}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            maxLength={40}
          />
          <TextField
            ref={passwordRef}
            surface="raised"
            label={signUpCopy.passwordLabel}
            hint={signUpCopy.passwordHint(PASSWORD_MIN_LENGTH)}
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry
            textContentType="newPassword"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
          <ErrorMessage message={errors.form} />
          <ActionButton title={busy ? signUpCopy.submitting : signUpCopy.submit} fullWidth loading={busy} onPress={() => void onSubmit()} />
        </View>
        <TextLink href={withContinuation(AUTH_SCREENS.signIn, from)} prefix={signUpCopy.haveAccount}>
          {signUpCopy.signIn}
        </TextLink>
      </AuthSection>
    </AuthPage>
  );
}
