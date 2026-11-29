import type { Meta, StoryObj } from '@storybook/react-vite';
import { Select } from './Select';
import { View } from './tw';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS } from './preset/presets';

const meta = {
  title: 'UI/Select',
  component: Select,
  args: { label: 'Role' },
  argTypes: {
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
} satisfies Meta<typeof Select>;
export default meta;
type Story = StoryObj<typeof meta>;

export const States: Story = {
  render: () => (
    <View className="max-w-content-form gap-4 p-4">
      <Select label="Role" value="editor">
        <option value="viewer">Viewer</option>
        <option value="editor">Editor</option>
        <option value="admin">Admin</option>
        <option value="owner">Owner</option>
      </Select>
      <Select label="Team" error="Choose a team." value="">
        <option value="">—</option>
        <option value="design">Design</option>
      </Select>
      <Select label="Locked" disabled value="editor">
        <option value="editor">Editor</option>
      </Select>
    </View>
  ),
};

const PRESET_OPTIONS = [
  { value: 'cobalt', label: 'Cobalt' },
  { value: 'amber', label: 'Amber' },
  { value: 'clay', label: 'Clay' },
  { value: 'azure', label: 'Azure' },
];

/** Preset showcase, options passed as data (NeonBlade's API). */
export const Neon: Story = {
  render: () => (
    <View className="max-w-content-form gap-5 p-4">
      <Select preset="cobalt" label="Home preset" value="cobalt" options={PRESET_OPTIONS} />
      <Select preset="amber" label="Rival preset" value="clay" options={PRESET_OPTIONS} />
      <Select preset="clay" label="Missing" value="" error="Choose a preset." options={[{ value: '', label: 'Choose one' }, ...PRESET_OPTIONS]} />
      <Select preset="azure" label="Locked" disabled value="azure" options={PRESET_OPTIONS} />
    </View>
  ),
};

/** Rounding is opt-in: `rounded` softens the well and the open list together. */
export const Rounded: Story = {
  render: () => (
    <View className="max-w-content-form gap-4 p-4">
      <Select rounded preset="azure" label="Rounded" value="amber" options={PRESET_OPTIONS} />
    </View>
  ),
};
