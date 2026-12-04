import { Banner } from '@acme/ui';
import { useAppTextForm } from '@acme/ui/form/text';
import { P, Section, View } from '@acme/ui/tw';
import { posCopy as copy } from './copy';
import { PanelHeading } from './parts';
import { usePosSession } from './session-store';
import { signInProblemCopy } from './sign-in-problems';

/** Staff email and password against Medusa's admin auth. Field values live in TanStack Form's store, never in the session. */
export function SignInPanel({ baseUrl }: { baseUrl: string }) {
  const problem = usePosSession((state) => state.problem);
  const signIn = usePosSession((state) => state.signIn);
  const form = useAppTextForm({
    defaultValues: { email: '', password: '' },
    onSubmit: async ({ value }) => {
      if (!value.email.trim() || !value.password) return;
      await signIn(baseUrl, value.email.trim(), value.password);
    },
  });

  return (
    <Section aria-labelledby="pos-sign-in" className="w-full max-w-md gap-5 self-center">
      <PanelHeading id="pos-sign-in">{copy.signIn.heading}</PanelHeading>
      <P className="my-0 font-sans text-base text-text-muted">{copy.signIn.intro}</P>
      <View className="gap-4">
        <form.AppField name="email" validators={{ onChange: ({ value }) => (value.trim() ? undefined : copy.signIn.emailRequired) }}>
          {(field) => (
            <field.TextField
              label={copy.signIn.email}
              surface="raised"
              keyboardType="email-address"
              textContentType="username"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
            />
          )}
        </form.AppField>
        <form.AppField name="password" validators={{ onChange: ({ value }) => (value ? undefined : copy.signIn.passwordRequired) }}>
          {(field) => (
            <field.TextField
              label={copy.signIn.password}
              surface="raised"
              secureTextEntry
              textContentType="password"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={() => void form.handleSubmit()}
            />
          )}
        </form.AppField>
      </View>
      {problem ? <Banner tone="danger" live="alert" title={signInProblemCopy[problem]} /> : null}
      <form.AppForm>
        <form.SubmitButton title={copy.signIn.submit} size="lg" fullWidth />
      </form.AppForm>
    </Section>
  );
}
