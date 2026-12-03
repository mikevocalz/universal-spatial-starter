import type { Meta, StoryObj } from '@storybook/react-vite';
import { useAppForm } from './form';
import { View } from './tw';
import { Text } from './Text';

const meta = { title: 'UI/Form' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Profile: Story = {
  render: function Render() {
    const form = useAppForm({
      defaultValues: { name: '', bio: '', room: '', terms: false, notifications: true },
      onSubmit: async ({ value }) => {
        alert(JSON.stringify(value, null, 2));
      },
    });
    return (
      <View className="max-w-content-form gap-4 p-4">
        <form.AppField
          name="name"
          validators={{ onChange: ({ value }) => (!value ? 'Name is required.' : undefined) }}
        >
          {(field) => <field.TextField label="Full name" placeholder="Maya Rodriguez" />}
        </form.AppField>
        <form.AppField
          name="bio"
          validators={{
            onChange: ({ value }) => (value.length > 160 ? 'Keep it under 160 characters.' : undefined),
          }}
        >
          {(field) => <field.Textarea label="Bio" placeholder="A few words about you" hint="Max 160 characters." />}
        </form.AppField>
        <form.AppField
          name="room"
          validators={{ onChange: ({ value }) => (!value ? 'Choose a room.' : undefined) }}
        >
          {(field) => (
            <field.Select
              label="Main room"
              options={[{ value: 'living', label: 'Living room' }, { value: 'study', label: 'Study' }, { value: 'bedroom', label: 'Bedroom' }]}
            />
          )}
        </form.AppField>
        <form.AppField name="notifications">
          {(field) => <field.Switch label="Email notifications" />}
        </form.AppField>
        <form.AppField
          name="terms"
          validators={{ onChange: ({ value }) => (!value ? 'You must accept the terms.' : undefined) }}
        >
          {(field) => <field.Checkbox label="Accept terms" />}
        </form.AppField>
        <View className="gap-2 pt-2">
          <form.AppForm>
            <form.SubmitButton title="Save profile" />
          </form.AppForm>
          <Text variant="caption" tone="muted">
            Validates on change; submit stays disabled until the form is valid.
          </Text>
        </View>
      </View>
    );
  },
};

/** Labs only: the Neon* field ports, the same bindings with `variant="neon"` fixed. */
export const LabsNeon: Story = {
  name: 'Labs (neon)',
  render: function Render() {
    const form = useAppForm({
      defaultValues: { name: '', room: 'study', alerts: true, terms: false },
      onSubmit: async () => {},
    });
    return (
      <View className="max-w-content-form gap-4 p-4">
        <form.AppField name="name" validators={{ onChange: ({ value }) => (!value ? 'Name is required.' : undefined) }}>
          {(field) => <field.NeonTextField preset="cobalt" label="Room name" placeholder="Garden studio" />}
        </form.AppField>
        <form.AppField name="room">
          {(field) => (
            <field.NeonSelect preset="cobalt" label="Main room" options={[{ value: 'living', label: 'Living room' }, { value: 'study', label: 'Study' }]} />
          )}
        </form.AppField>
        <form.AppField name="alerts">
          {(field) => <field.NeonSwitch preset="cobalt" label="Delivery alerts" />}
        </form.AppField>
        <form.AppField name="terms">
          {(field) => <field.NeonCheckbox preset="cobalt" label="I accept the sharing terms" />}
        </form.AppField>
      </View>
    );
  },
};
