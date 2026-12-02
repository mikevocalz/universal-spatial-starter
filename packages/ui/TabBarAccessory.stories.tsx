import type { Meta, StoryObj } from '@storybook/react-vite';
import { TabBarAccessory } from './TabBarAccessory';
import { CONTROL_TONES, PRESET_TONE, TONE_CLASSES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { View, Text } from './tw';

const meta = {
  title: 'UI/TabBarAccessory',
  component: TabBarAccessory,
  args: {
    children: <Text className="text-sm text-text">Your download is ready to view</Text>,
  },
  argTypes: {
    preset: { control: 'inline-radio', options: PRESETS },
    color: { control: 'select', options: [undefined, ...CONTROL_TONES] },
    tone: { control: 'inline-radio', options: ['default', 'accent'] },
  },
} satisfies Meta<typeof TabBarAccessory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Pressable: Story = {
  args: {
    onPress: () => {},
    'aria-label': 'Open the mini player',
    children: (
      <View className="flex-row items-center gap-3">
        <Text className="font-display text-sm text-text">Now playing</Text>
        <Text className="text-sm text-text-muted">Ride On, King Jesus</Text>
      </View>
    ),
  },
};

export const AccentTone: Story = {
  args: {
    tone: 'accent',
    children: (
      <Text className="font-display text-sm text-text">
        Download in progress: 3 of 12 tracks
      </Text>
    ),
  },
};

/** Labs only: `preset` opts into the night slab and the solid tone face, one pair per preset. ATELIER routes leave it out. */
export const Presets: Story = {
  render: () => (
    <View className="gap-4">
      {PRESETS.map((d) => (
        <View key={d} className="gap-2">
          <TabBarAccessory preset={d}>
            <Text className="font-display text-sm text-ink-50">{PRESET_NAME[d]}</Text>
            <Text className="text-sm text-silver-300">Rooftop set starts at 9</Text>
          </TabBarAccessory>
          <TabBarAccessory preset={d} tone="accent">
            <Text className={`font-display text-sm ${TONE_CLASSES[PRESET_TONE[d]].onFace}`}>{PRESET_NAME[d]}: 3 of 12 tracks</Text>
          </TabBarAccessory>
        </View>
      ))}
    </View>
  ),
};

/** States: the raised slab, pressable, and the sunken accent slab. An accessory has no empty, loading or error state; it is absent when there is nothing to show. */
export const States: Story = {
  render: () => (
    <View className="gap-4">
      <TabBarAccessory>
        <Text className="text-sm text-text">Your download is ready to view</Text>
      </TabBarAccessory>
      <TabBarAccessory onPress={() => {}} aria-label="Open the mini player">
        <Text className="font-display text-sm text-text">Now playing</Text>
      </TabBarAccessory>
      <TabBarAccessory tone="accent">
        <Text className="font-display text-sm text-text">Download in progress: 3 of 12 tracks</Text>
      </TabBarAccessory>
    </View>
  ),
};
