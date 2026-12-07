'use client';
import { authContinuation, withContinuation, webReturnPath } from '../../account/room-return';
import { useRef } from 'react';
import { useRouter, useSearchParams } from 'solito/navigation';
import { AUTH_SCREENS, PASSWORD_MIN_LENGTH, appURL } from '@acme/auth';
import { ErrorMessage, TextField, useInstanceStore, useStore } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { auth, authOrigin } from '../../account/auth-client';
import { profilePhoneCopy, signupAuthError, signupFieldCopy, signupLanguageCopy } from '../../copy/account-localized';
import type { WebLanguage } from '../../copy/web-language';
import { emailFieldProblem, newPasswordFieldProblem } from './form-checks';
import { ActionButton, AuthPage, AuthSection, TextLink, focusFirstInvalid, type FieldHandle } from './parts';

type Checks = { name?: boolean; email?: ReturnType<typeof emailFieldProblem>; password?: ReturnType<typeof newPasswordFieldProblem> };
type SignUpForm = { name: string; email: string; phone: string; password: string; errors: Checks & { form?: { code: string; status: number } }; busy: boolean };

function fieldMessages(checks: Checks, language: WebLanguage) {
  const copy = signupFieldCopy(language);
  return {
    name: checks.name ? copy.nameRequired : undefined,
    email: checks.email ? copy[checks.email] : undefined,
    password: checks.password === 'passwordShort' ? copy.passwordShort(PASSWORD_MIN_LENGTH) : checks.password ? copy[checks.password] : undefined,
  };
}

/**
 * Email sign-up: name, address, password. The verification link returns to
 * the account tab on the website with `?verified=1`, which shows a quiet
 * confirmation there.
 */
export function SignUpScreen({ language = 'en' }: { language?: WebLanguage } = {}) {
  const signUpCopy = signupLanguageCopy(language);
  const phoneCopy = profilePhoneCopy(language);
  const router = useRouter();
  const from = authContinuation(useSearchParams()?.get('from'));
  const form = useInstanceStore<SignUpForm>(() => ({ name: '', email: '', phone: '', password: '', errors: {}, busy: false }));
  const { name, email, phone, password, errors, busy } = useStore(form);
  const messages = fieldMessages(errors, language);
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
      name: name.trim() === '',
      email: emailFieldProblem(email),
      password: newPasswordFieldProblem(password),
    };
    setErrors(next);
    const invalid = fieldMessages(next, language);
    if (focusFirstInvalid([[invalid.name, nameRef], [invalid.email, emailRef], [invalid.password, passwordRef]])) return;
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
    setErrors({ form: { code: result.error.code, status: result.error.status } });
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
            error={messages.name}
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
            error={messages.email}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
          />
          <TextField
            surface="raised"
            label={phoneCopy.label}
            hint={phoneCopy.signUpHint}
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
            error={messages.password}
            secureTextEntry
            textContentType="newPassword"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
          <ErrorMessage message={errors.form ? signupAuthError(errors.form, language) : undefined} />
          <ActionButton title={busy ? signUpCopy.submitting : signUpCopy.submit} fullWidth loading={busy} onPress={() => void onSubmit()} />
        </View>
        <TextLink href={withContinuation(AUTH_SCREENS.signIn, from)} prefix={signUpCopy.haveAccount}>
          {signUpCopy.signIn}
        </TextLink>
      </AuthSection>
    </AuthPage>
  );
}
