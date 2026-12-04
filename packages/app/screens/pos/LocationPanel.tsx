import type { StoreApi } from 'zustand/vanilla';
import type { RegisterState } from '@acme/commerce/square-pos/register-store';
import { errorMessage } from '@acme/commerce/square-pos/copy';
import { Badge, Banner, Button, EmptyState, LoadingSkeleton, TextField, useStore } from '@acme/ui';
import { P, Section, Text, View } from '@acme/ui/tw';
import { posCopy as copy } from './copy';
import { PanelHeading } from './parts';
import { usePosSession } from './session-store';
import { usePosUi } from './ui-store';

type Register = StoreApi<RegisterState>;

function SignOutButton() {
  const signOut = usePosSession((state) => state.signOut);
  return <Button title={copy.signOut} variant="ghost" size="md" onPress={() => signOut()} />;
}

/** No list-locations route exists for POS staff, so the location is entered by its Square ID. */
export function LocationForm({ register }: { register: Register }) {
  const draft = usePosUi((state) => state.locationDraft);
  const error = usePosUi((state) => state.errors.location);
  const set = usePosUi((state) => state.set);
  const setError = usePosUi((state) => state.setError);

  const submit = () => {
    const id = draft.trim();
    if (!id) return setError('location', copy.location.required);
    setError('location', undefined);
    void register.getState().selectLocation(id);
  };

  return (
    <Section aria-labelledby="pos-location" className="w-full max-w-md gap-5 self-center">
      <View className="flex-row items-center justify-between gap-3">
        <PanelHeading id="pos-location">{copy.location.heading}</PanelHeading>
        <SignOutButton />
      </View>
      <P className="my-0 font-sans text-base text-text-muted">{copy.location.intro}</P>
      <TextField
        label={copy.location.label}
        surface="raised"
        value={draft}
        onChangeText={(value) => set('locationDraft', value)}
        error={error}
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button title={copy.location.submit} size="lg" fullWidth onPress={submit} />
    </Section>
  );
}

/** Where the register is selling and who is signed in, with the way out of both. */
export function LocationBar({ register }: { register: Register }) {
  const locationId = useStore(register, (state) => state.locationId);
  const role = useStore(register, (state) => state.me?.role ?? null);

  const change = () => {
    usePosUi.getState().set('locationDraft', locationId ?? '');
    register.getState().leaveLocation();
  };

  return (
    <View className="flex-row flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
      <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
        <Text selectable className="font-sans text-base font-semibold text-text">
          {copy.location.current(locationId ?? '')}
        </Text>
        {role ? <Badge label={copy.roles[role]} /> : null}
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <Button title={copy.location.change} variant="outline" size="md" onPress={change} />
        <SignOutButton />
      </View>
    </View>
  );
}

export function LocationLoading() {
  return (
    <View role="status" aria-label={copy.location.loading} className="gap-3">
      <Text className="font-sans text-base text-text-muted">{copy.location.loading}</Text>
      <LoadingSkeleton count={4} />
    </View>
  );
}

export function LocationProblem({ register }: { register: Register }) {
  const error = useStore(register, (state) => state.error);
  const locationId = useStore(register, (state) => state.locationId);
  return (
    <Banner
      tone="danger"
      live="alert"
      title={copy.location.loadFailed}
      description={errorMessage(error?.code ?? 'unknown')}
      action={locationId ? <Button title={copy.location.retry} variant="outline" size="md" onPress={() => void register.getState().selectLocation(locationId)} /> : undefined}
    />
  );
}

export function NoRole() {
  return <EmptyState title={copy.noRole.title} description={copy.noRole.description} action={<SignOutButton />} />;
}
