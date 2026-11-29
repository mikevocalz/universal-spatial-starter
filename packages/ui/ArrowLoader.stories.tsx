import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrowLoader } from './progress/ArrowLoader';
import { colorControl, PresetGrid, presetControl } from './progress/story-kit';
import { View } from './tw';

const meta = {
  title: 'Progress/Arrow loader',
  component: ArrowLoader,
  args: { height: 24, speed: 900, count: 10, direction: 'right', preset: 'amber', indeterminate: true },
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
    preset: presetControl,
    color: colorControl,
    height: { control: { type: 'range', min: 10, max: 48, step: 2 } },
    count: { control: { type: 'range', min: 3, max: 24, step: 1 } },
    speed: { control: { type: 'range', min: 200, max: 3000, step: 50 } },
    direction: { control: 'inline-radio', options: ['right', 'left'] },
  },
  render: (args) => (
    <View className="max-w-xl p-4">
      <ArrowLoader {...args} />
    </View>
  ),
} satisfies Meta<typeof ArrowLoader>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithValue: Story = { args: { indeterminate: false, value: 40 } };

export const Presets: Story = {
  render: () => (
    <PresetGrid>
      {(preset) => (
        <View className="gap-3">
          <ArrowLoader preset={preset} />
          <ArrowLoader preset={preset} height={14} count={16} direction="left" />
          <ArrowLoader preset={preset} height={28} value={70} />
        </View>
      )}
    </PresetGrid>
  ),
};
