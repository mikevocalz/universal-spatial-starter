import { useRef, useState } from 'react';
import { Banner, Button, TextField } from '@acme/ui';
import { P, Section, View } from '@acme/ui/tw';
import { posCopy as copy } from './copy';
import { PanelHeading } from './parts';
import { usePosSession } from './session-store';
import { signInProblemCopy } from './sign-in-problems';

type FieldHandle = { focus: () => void };

/**
 * Match the native account sign-in pattern: keep short-lived credentials
 * local and render Kit fields. The web adapter keeps the TanStack form; two
 * native inputs do not need to load its group and validation runtimes.
 */
export function SignInPanel({ baseUrl }: { baseUrl: string }) {
  const problem = usePosSession((state) => state.problem);
  const signIn = usePosSession((state) => state.signIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailTouched, touchEmail] = useState(false);
  const [passwordTouched, touchPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [unexpectedError, setUnexpectedError] = useState(false);
  const submitting = useRef(false);
  const emailRef = useRef<FieldHandle>(null);
  const passwordRef = useRef<FieldHandle>(null);
  const trimmedEmail = email.trim();

  async function submit() {
    if (submitting.current) return;
    touchEmail(true);
    touchPassword(true);
    if (!trimmedEmail || !password) {
      (!trimmedEmail ? emailRef : passwordRef).current?.focus();
      return;
    }
    // Button and keyboard can both submit before the next render.
    submitting.current = true;
    setBusy(true);
    setUnexpectedError(false);
    try {
      if (await signIn(baseUrl, trimmedEmail, password)) setPassword('');
    } catch {
      setUnexpectedError(true);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const message = unexpectedError ? copy.signIn.unknown : problem ? signInProblemCopy[problem] : null;
  return (
    <Section aria-labelledby="pos-sign-in" className="w-full max-w-md gap-5 self-center">
      <PanelHeading id="pos-sign-in">{copy.signIn.heading}</PanelHeading>
      <P className="my-0 font-sans text-base text-text-muted">{copy.signIn.intro}</P>
      <View className="gap-4">
        <TextField
          ref={emailRef}
          label={copy.signIn.email}
          surface="raised"
          value={email}
          onChangeText={setEmail}
          onBlur={() => touchEmail(true)}
          error={emailTouched && !trimmedEmail ? copy.signIn.emailRequired : undefined}
          disabled={busy}
          keyboardType="email-address"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <TextField
          ref={passwordRef}
          label={copy.signIn.password}
          surface="raised"
          value={password}
          onChangeText={setPassword}
          onBlur={() => touchPassword(true)}
          error={passwordTouched && !password ? copy.signIn.passwordRequired : undefined}
          disabled={busy}
          secureTextEntry
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
      </View>
      {message ? <Banner tone="danger" live="alert" title={message} /> : null}
      <Button title={copy.signIn.submit} size="lg" fullWidth loading={busy} disabled={busy} onPress={() => void submit()} />
    </Section>
  );
}
