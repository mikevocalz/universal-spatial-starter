import type { Meta, StoryObj } from '@storybook/react-vite';
import { FieldGroup } from './FieldGroup';
import { TextField } from './TextField';
import { Switch } from './Switch';
import { Checkbox } from './Checkbox';
import { View } from './tw';
import { PRESETS, PRESET_NAME } from './preset/presets';

const meta = {
  title: 'UI/FieldGroup',
  component: FieldGroup,
  args: { children: null },
} satisfies Meta<typeof FieldGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

/** No props: night panels with a Amber orange cap; a Cobalt section beside it. */
export const SettingsForm: Story = {
  render: () => (
    <View className="max-w-content-form p-4">
      <FieldGroup>
        <FieldGroup.Section title="Profile">
          <TextField label="Full name" defaultValue="Maya Rodriguez" />
          <TextField label="Email" defaultValue="maya@example.com" hint="Used for sign-in." />
        </FieldGroup.Section>
        <FieldGroup.Section title="Notifications" preset="cobalt">
          <Switch preset="cobalt" value onChange={() => {}} label="Rehearsal reminders" />
          <Switch preset="cobalt" value={false} onChange={() => {}} label="Weekly digest" />
          <FieldGroup.SectionFooter>
            Reminders arrive the evening before a rehearsal.
          </FieldGroup.SectionFooter>
        </FieldGroup.Section>
      </FieldGroup>
    </View>
  ),
};

/** Preset showcase, on a light page: the panels scope the dark theme, so labels stay legible. */
export const Presets: Story = {
  render: () => (
    <View className="scheme-light bg-ink-50 p-4">
      <View className="max-w-content-form">
        <FieldGroup>
          {PRESETS.map((d) => (
            <FieldGroup.Section key={d} title={PRESET_NAME[d]} preset={d}>
              <Checkbox preset={d} checked onChange={() => {}} label={`Follow ${PRESET_NAME[d]}`} />
              <Switch preset={d} value={false} onChange={() => {}} label="Delivery alerts" />
            </FieldGroup.Section>
          ))}
        </FieldGroup>
      </View>
    </View>
  ),
};
