import type { Meta, StoryObj } from '@storybook/react-vite';
import { LoadingSkeleton } from './LoadingSkeleton';
import { View } from './tw';
import { Text } from './Text';
import { PRESETS, PRESET_NAME } from './preset/presets';

const meta = {
  title: 'UI/LoadingSkeleton',
  component: LoadingSkeleton,
} satisfies Meta<typeof LoadingSkeleton>;
export default meta;
type Story = StoryObj<typeof meta>;

/** No props is a line; the schedule uses `count={6} className="h-12 w-full"`. */
export const Variants: Story = {
  argTypes: {
    preset: { control: 'inline-radio', options: PRESETS },
    variant: { control: 'inline-radio', options: ['line', 'card', 'avatar', 'custom'] },
  },
  render: (args) => (
    <View className="max-w-content-feed gap-4 p-4">
      <LoadingSkeleton {...args} />
      <LoadingSkeleton variant="line" count={3} />
      <LoadingSkeleton variant="card" />
      <LoadingSkeleton variant="avatar" />
    </View>
  ),
};

/** Labs only: `preset` opts into the skyline shimmer, a card per preset. ATELIER routes leave it out. */
export const Presets: Story = {
  render: () => (
    <View className="max-w-content-feed gap-6 p-4">
      <LoadingSkeleton count={6} className="h-12 w-full" />
      {PRESETS.map((d) => (
        <View key={d} className="gap-2">
          <Text tone="muted">{PRESET_NAME[d]}</Text>
          <View className="flex-row items-center gap-3">
            <LoadingSkeleton variant="avatar" preset={d} />
            <View className="flex-1"><LoadingSkeleton variant="card" preset={d} /></View>
          </View>
        </View>
      ))}
    </View>
  ),
};

/** States: loading only, by design. Each block takes the corner of what it stands in for: line small, card media radius, avatar a circle. */
export const States: Story = {
  render: () => (
    <View className="max-w-content-feed gap-4 p-4">
      <View className="flex-row items-center gap-3">
        <LoadingSkeleton variant="avatar" />
        <View className="flex-1 gap-2"><LoadingSkeleton variant="line" count={2} /></View>
      </View>
      <LoadingSkeleton variant="card" />
      <LoadingSkeleton variant="custom" className="aspect-[4/5] w-48" />
    </View>
  ),
};
