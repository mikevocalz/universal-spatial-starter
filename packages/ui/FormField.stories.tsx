import type { Meta, StoryObj } from '@storybook/react-vite';
import { FormField } from './FormField';
import { TextField } from './TextField';
import { SegmentedControl } from './SegmentedControl';
import { View } from './tw';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { check } from './story-assert';

const meta = {
  title: 'UI/FormField',
  component: FormField,
  args: { label: 'Field', children: null },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'neon'] },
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

/** FormField wraps any control in the kit label + hint / error shell. */
export const WrappingCustomControls: Story = {
  render: () => (
    <View className="max-w-content-form gap-5 p-4">
      <FormField label="Default view" hint="FormField wraps anything.">
        <SegmentedControl aria-label="Default view" options={VIEWS} value="week" onChange={() => {}} />
      </FormField>
      <TextField label="Compare: TextField" placeholder="Composed variant" />
    </View>
  ),
};

/** Hint, error and disabled, side by side. */
export const States: Story = {
  render: () => (
    <View className="max-w-content-form gap-5 p-4">
      <FormField label="With a hint" hint="Shown under the control in text-muted.">
        <SegmentedControl aria-label="With a hint" options={VIEWS} value="day" onChange={() => {}} />
      </FormField>
      <FormField label="With an error" error="Pick a view to continue.">
        <SegmentedControl aria-label="With an error" options={VIEWS} value="day" onChange={() => {}} />
      </FormField>
      <FormField label="Disabled" disabled hint="The label mutes with the control.">
        <SegmentedControl aria-label="Disabled" options={VIEWS} value="week" onChange={() => {}} />
      </FormField>
    </View>
  ),
  /** Browser check: the error is announced as an alert. */
  play: async ({ canvas }) => {
    check(canvas.getByRole('alert').textContent === 'Pick a view to continue.', 'the error is not an alert');
  },
};

/** Labs only: `variant="neon"` draws the tone nameplate; `tone` and `preset` apply here. */
export const LabsNeon: Story = {
  name: 'Labs (neon)',
  render: () => (
    <View className="max-w-content-form gap-5 p-4">
      {PRESETS.map((d) => (
        <FormField key={d} variant="neon" preset={d} label={PRESET_NAME[d]} hint="The nameplate takes the preset tone.">
          <SegmentedControl variant="neon" aria-label={PRESET_NAME[d]} preset={d} options={VIEWS} value="week" onChange={() => {}} />
        </FormField>
      ))}
      <FormField variant="neon" preset="cobalt" label="Calendar view" error="Pick a view to continue.">
        <SegmentedControl variant="neon" aria-label="Calendar view" preset="cobalt" options={VIEWS} value="day" onChange={() => {}} />
      </FormField>
    </View>
  ),
};
