import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProgressBar } from './progress/ProgressBar';
import { colorControl, PresetGrid, presetControl } from './progress/story-kit';
import { View } from './tw';
import { check } from './story-assert';

const meta = {
  title: 'Progress/Progress bar',
  component: ProgressBar,
  args: { value: 62, max: 100, indeterminate: false, preset: 'amber', variant: 'solid', size: 'md', blocks: 16, seed: 1, showLabel: true, label: 'Building Amber', glow: true },
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
    preset: presetControl,
    color: colorControl,
    variant: { control: 'inline-radio', options: ['solid', 'segmented', 'striped', 'pulse'] },
    size: { control: 'inline-radio', options: ['xs', 'sm', 'md', 'lg'] },
    blocks: { control: { type: 'range', min: 4, max: 40, step: 1 } },
  },
  render: (args) => (
    <View className="max-w-3xl p-4">
      <ProgressBar {...args} />
    </View>
  ),
} satisfies Meta<typeof ProgressBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Indeterminate: Story = { args: { indeterminate: true, label: 'Loading the block' } };

/** Each preset's skyline at 40%, in every variant. */
export const Presets: Story = {
  render: () => (
    <PresetGrid>
      {(preset) => (
        <View className="gap-4">
          <ProgressBar preset={preset} value={40} variant="solid" showLabel label="Solid" />
          <ProgressBar preset={preset} value={55} variant="segmented" showLabel label="Segmented" size="sm" />
          <ProgressBar preset={preset} value={70} variant="striped" showLabel label="Striped" size="lg" />
          <ProgressBar preset={preset} value={85} variant="pulse" showLabel label="Pulse" />
          <ProgressBar preset={preset} indeterminate size="sm" accessibilityLabel="Loading" />
        </View>
      )}
    </PresetGrid>
  ),
};

/** G18: a level read off a scale (care meter, bond) — role="meter". */
export const Meter: Story = {
  args: { role: 'meter', value: 74, label: 'Bond', size: 'sm', showLabel: true },
  /** Browser check: role="meter" renders a real `<meter>` holding the value. */
  play: async ({ canvas }) => {
    const meter = canvas.getByRole('meter');
    check(meter instanceof HTMLMeterElement, `meter is <${meter.tagName.toLowerCase()}>`);
    check(meter.value === 74, `meter value ${meter.value}, not 74`);
  },
};
