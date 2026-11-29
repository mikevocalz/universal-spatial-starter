import type { Meta, StoryObj } from '@storybook/react-vite';
import { FormField } from './FormField';
import { TextField } from './TextField';
import { SegmentedControl } from './SegmentedControl';
import { View } from './tw';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';

const meta = {
  title: 'UI/FormField',
  component: FormField,
  args: { label: 'Field', children: null },
  argTypes: {
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
} satisfies Meta<typeof FormField>;
export default meta;
type Story = StoryObj<typeof meta>;

const VIEWS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
] as const;

/** FormField wraps any control in the neon nameplate + hint / error shell. */
export const WrappingCustomControls: Story = {
  render: () => (
    <View className="max-w-content-form gap-5 p-4">
      <FormField label="Default view" hint="FormField wraps anything.">
        <SegmentedControl options={VIEWS} value="week" onChange={() => {}} />
      </FormField>
      <FormField label="Calendar view" preset="cobalt" error="Pick a view to continue.">
        <SegmentedControl preset="cobalt" options={VIEWS} value="day" onChange={() => {}} />
      </FormField>
      <TextField label="Compare: TextField" placeholder="Composed variant" />
    </View>
  ),
};

/** Preset showcase. */
export const Presets: Story = {
  render: () => (
    <View className="max-w-content-form gap-5 p-4">
      {PRESETS.map((d) => (
        <FormField key={d} preset={d} label={PRESET_NAME[d]} hint="The nameplate takes the preset tone.">
          <SegmentedControl preset={d} options={VIEWS} value="week" onChange={() => {}} />
        </FormField>
      ))}
    </View>
  ),
};
