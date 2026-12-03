import type { Meta, StoryObj } from '@storybook/react-vite';
import { FieldGroup } from './FieldGroup';
import { TextField } from './TextField';
import { Switch } from './Switch';
import { Checkbox } from './Checkbox';
import { View } from './tw';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { check } from './story-assert';

const meta = {
  title: 'UI/FieldGroup',
  component: FieldGroup,
  args: { children: null },
} satisfies Meta<typeof FieldGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The kit panels: raised surface, `border` edge, card radius, a header strip over a `border` rule. */
export const SettingsForm: Story = {
  render: () => (
    <View className="max-w-content-form p-4">
      <FieldGroup>
        <FieldGroup.Section title="Profile">
          <TextField label="Full name" defaultValue="Maya Rodriguez" />
          <TextField label="Email" defaultValue="maya@example.com" hint="Used for sign-in." />
        </FieldGroup.Section>
        <FieldGroup.Section title="Notifications">
          <FieldGroup.SectionHeader>Reminders</FieldGroup.SectionHeader>
          <Switch value onChange={() => {}} label="Rehearsal reminders" />
          <Switch value={false} onChange={() => {}} label="Weekly digest" />
          <Checkbox checked onChange={() => {}} label="Also send a text" />
          <FieldGroup.SectionFooter>
            Reminders arrive the evening before a rehearsal.
          </FieldGroup.SectionFooter>
        </FieldGroup.Section>
        <FieldGroup.Section>
          <TextField label="A section with no title" defaultValue="Kitchen" />
        </FieldGroup.Section>
      </FieldGroup>
    </View>
  ),
  /** Browser check: each titled section is a group named by its title. */
  play: async ({ canvas }) => {
    check(canvas.getByRole('group', { name: 'Profile' }) !== null, 'the Profile section is not a named group');
    check(canvas.getByRole('heading', { level: 3, name: 'Notifications' }) !== null, 'the section title is not a level-3 heading');
  },
};

/** Labs only: `variant="neon"` draws night panels with a tone cap bar; they scope the dark theme on a light page. */
export const LabsNeon: Story = {
  name: 'Labs (neon)',
  render: () => (
    <View className="max-w-content-form p-4">
      <FieldGroup>
        {PRESETS.map((d) => (
          <FieldGroup.Section key={d} variant="neon" title={PRESET_NAME[d]} preset={d}>
            <Checkbox variant="neon" preset={d} checked onChange={() => {}} label={`Follow ${PRESET_NAME[d]}`} />
            <Switch variant="neon" preset={d} value={false} onChange={() => {}} label="Delivery alerts" />
          </FieldGroup.Section>
        ))}
      </FieldGroup>
    </View>
  ),
};
