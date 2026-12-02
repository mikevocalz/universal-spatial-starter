import type { Meta, StoryObj } from '@storybook/react-vite';
import { Collapsible } from './Collapsible';
import { Text } from './Text';
import { View } from './tw';
import { PRESETS, PRESET_NAME } from './preset/presets';

const meta = {
  title: 'UI/Collapsible',
  component: Collapsible,
  args: {
    label: 'Rehearsal notes',
    isOpen: true,
    onOpenChange: () => {},
    children: (
      <Text variant="caption" tone="muted">
        Run the second verse a cappella before the full band comes back in.
      </Text>
    ),
  },
} satisfies Meta<typeof Collapsible>;
export default meta;
type Story = StoryObj<typeof meta>;

/** States: open and closed on the ATELIER face. A disclosure has no empty, loading or error state. Setting the preset control opts into the labs look (web; native uses the OS disclosure). */
export const States: Story = {
  argTypes: { preset: { control: 'inline-radio', options: PRESETS } },
  render: (args) => (
    <View className="max-w-content-form gap-3 p-4">
      <Collapsible label="Rehearsal notes" isOpen onOpenChange={() => {}} preset={args.preset}>
        <Text variant="caption" tone="muted">
          Run the second verse a cappella before the full band comes back in.
        </Text>
      </Collapsible>
      <Collapsible label="Travel details" isOpen={false} onOpenChange={() => {}} preset={args.preset}>
        <Text variant="caption" tone="muted">
          Coach leaves the church at 6:15 AM.
        </Text>
      </Collapsible>
    </View>
  ),
};

/** Labs only: `preset` opts into the night row with a tone bar, one per preset. ATELIER routes leave it out. */
export const Presets: Story = {
  render: () => (
    <View className="max-w-content-form gap-3 p-4">
      {PRESETS.map((d) => (
        <Collapsible key={d} label={PRESET_NAME[d]} isOpen onOpenChange={() => {}} preset={d}>
          <Text variant="caption" tone="muted">Open rows take the preset accent bar.</Text>
        </Collapsible>
      ))}
    </View>
  ),
};
