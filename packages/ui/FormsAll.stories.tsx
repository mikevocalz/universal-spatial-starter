import type { Meta, StoryObj } from '@storybook/react-vite';
import { useAppForm, useFormStore } from './form';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { TextField } from './TextField';
import { Select } from './Select';
import { Checkbox } from './Checkbox';
import { Switch } from './Switch';
import { PRESET_NAME, PRESETS, type Preset } from './preset/presets';
import { PRESET_TONE, TONE_CLASSES } from './preset/tones';
import { Form, Heading, Main, Paragraph, Section } from './html';
import { Text } from './Text';
import { View } from './tw';
import { useInstanceStore, useStore } from './use-instance-store';

const meta = {
  title: 'Forms/All',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const PRESET_OPTIONS = PRESETS.map((d) => ({ value: d, label: PRESET_NAME[d] }));

function PresetRow({ preset }: { preset: Preset }) {
  const store = useInstanceStore(() => ({ on: true, follow: preset !== 'amber' }));
  const { on, follow } = useStore(store);
  return (
    <Section aria-label={PRESET_NAME[preset]} className="gap-4">
      <Heading level={2} className="my-0 font-display text-xl text-ink-50">{PRESET_NAME[preset]}</Heading>
      <View className="gap-4 md:flex-row md:items-start">
        <TextField containerClassName="md:flex-1" variant="neon" preset={preset} label="Room name" placeholder="North living room" />
        <Select containerClassName="md:flex-1" variant="neon" preset={preset} label="Rival" value={preset} options={PRESET_OPTIONS} />
      </View>
      <View className="gap-4 md:flex-row md:items-center">
        <View className="md:flex-1">
          <Checkbox variant="neon" preset={preset} checked={follow} onChange={(v) => store.setState({ follow: v })} label="Follow this preset" />
        </View>
        <View className="md:flex-1">
          <Switch variant="neon" preset={preset} value={on} onChange={(v) => store.setState({ on: v })} label="Delivery alerts" />
        </View>
      </View>
      <View className="flex-row flex-wrap items-center gap-4">
        <Button variant="cornerCut" preset={preset} title="Add to bag" onPress={() => {}} />
        <IconButton variant="cornerCut" preset={preset} aria-label="Add a room" icon={<Text className={`font-display ${TONE_CLASSES[PRESET_TONE[preset]].onFace}`}>＋</Text>} />
      </View>
    </Section>
  );
}

type Signup = { room: string; preset: string; story: string; alerts: boolean; rules: boolean };

function SignupForm() {
  const result = useInstanceStore<{ submitted: Signup | null }>(() => ({ submitted: null }));
  const submitted = useStore(result, (s) => s.submitted);
  const form = useAppForm({
    defaultValues: { room: '', preset: '', story: '', alerts: true, rules: false } as Signup,
    onSubmit: async ({ value }) => {
      result.setState({ submitted: value });
    },
  });
  const preset = useFormStore(form.store, (s) => s.values.preset) as Preset | '';
  const tone = preset ? PRESET_TONE[preset] : 'orange';

  return (
    <Section aria-label="Start a room" className="max-w-content-form gap-5">
      <Heading level={2} className="my-0 font-display text-2xl text-ink-50">Start a room</Heading>
      <Paragraph className="my-0 text-silver-300">
        The form takes the colour of the preset you pick. Submit with empty fields to see the errors.
      </Paragraph>
      <Form
        className="gap-5"
        aria-label="Start a room"
        // Web: Enter in a field submits through TanStack Form instead of reloading the page.
        {...({ onSubmit: (e: { preventDefault: () => void }) => { e.preventDefault(); void form.handleSubmit(); } } as object)}
      >
        <form.AppField
          name="room"
          validators={{
            onChange: ({ value }) =>
              !value.trim() ? 'Give your room a name.' : value.trim().length < 3 ? 'Use at least 3 characters.' : undefined,
          }}
        >
          {(field) => <field.NeonTextField tone={tone} label="Room name" placeholder="Garden studio" />}
        </form.AppField>
        <form.AppField name="preset" validators={{ onChange: ({ value }) => (!value ? 'Choose a home preset.' : undefined) }}>
          {(field) => (
            <field.NeonSelect
              tone={tone}
              label="Home preset"
              options={[{ value: '', label: 'Choose one' }, ...PRESET_OPTIONS]}
            />
          )}
        </form.AppField>
        <form.AppField
          name="story"
          validators={{ onChange: ({ value }) => (value.length > 140 ? 'Keep it under 140 characters.' : undefined) }}
        >
          {(field) => <field.NeonTextarea tone={tone} label="Room notes" placeholder="Light, size and the pieces you already own" hint="Optional, up to 140 characters." />}
        </form.AppField>
        <form.AppField name="alerts">
          {(field) => <field.NeonSwitch tone={tone} label="Delivery alerts" />}
        </form.AppField>
        <form.AppField name="rules" validators={{ onChange: ({ value }) => (!value ? 'Accept the sharing terms to continue.' : undefined) }}>
          {(field) => <field.NeonCheckbox tone={tone} label="I accept the sharing terms" />}
        </form.AppField>
        <form.AppForm>
          <form.SubmitButton variant="cornerCut" tone={tone} title="Save room" />
        </form.AppForm>
      </Form>
      {submitted ? (
        <View role="status" aria-live="polite" className="gap-1 border-2 border-leaf-500 bg-ink-900 p-4">
          <Text className="font-display text-leaf-400">Saved {submitted.room}</Text>
          <Text className="text-sm text-silver-300">
            {PRESET_NAME[submitted.preset as Preset]}, alerts {submitted.alerts ? 'on' : 'off'}.
          </Text>
        </View>
      ) : null}
    </Section>
  );
}

/** Every NeonBlade input variant in every preset, then a TanStack form that validates and submits. */
export const All: Story = {
  render: () => (
    <Main className="min-h-screen gap-12 bg-ink-950 px-4 py-8 md:px-10">
      <SignupForm />
      {PRESETS.map((d) => <PresetRow key={d} preset={d} />)}
    </Main>
  ),
};

/** Just the form, for testing validation and submit. */
export const SignupValidation: Story = {
  render: () => (
    <Main className="min-h-screen bg-ink-950 px-4 py-8 md:px-10">
      <SignupForm />
    </Main>
  ),
};
