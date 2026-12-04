import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge';
import { View } from './tw';
import { PRESETS } from './preset/presets';

const TONES = ['neutral', 'primary', 'accent', 'success', 'info', 'inverse', 'danger'] as const;
const SIZES = ['xs', 'sm', 'md'] as const;

const meta = {
  title: 'UI/Badge',
  component: Badge,
  args: { label: 'Badge' },
  argTypes: {
    tone: { control: 'select', options: [undefined, ...TONES] },
    size: { control: 'inline-radio', options: SIZES },
    dot: { control: 'inline-radio', options: ['none', 'solid', 'pulse', 'flicker'] },
  },
} satisfies Meta<typeof Badge>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The kit badge with the controls: no tone is the neutral status chip. */
export const Default: Story = { args: { label: 'Booking' } };

/**
 * Every tone at every size, on the page and on the raised surface. A badge is
 * a label, not a control: it has no hover, pressed, focus or disabled state.
 */
export const TonesBySize: Story = {
  render: () => (
    <View className="gap-3 p-4">
      {(['bg-bg', 'bg-surface-raised'] as const).map((surface) => (
        <View key={surface} className={`gap-3 p-3 ${surface}`}>
          {SIZES.map((size) => (
            <View key={size} className="flex-row flex-wrap items-center gap-3">
              {TONES.map((tone) => (
                <Badge key={tone} tone={tone} size={size} label={tone[0]!.toUpperCase() + tone.slice(1)} />
              ))}
            </View>
          ))}
        </View>
      ))}
    </View>
  ),
};

/** The status light, solid and animated; reduced motion draws the solid dot. */
export const StatusLights: Story = {
  render: () => (
    <View className="flex-row flex-wrap items-center gap-3 p-4">
      <Badge tone="neutral" size="md" dot="solid" label="Waiting for a grown-up" />
      <Badge tone="success" dot="pulse" label="Live" />
      <Badge tone="danger" dot="flicker" label="Offline" />
      <Badge tone="info" size="xs" dot="solid" label="New" />
    </View>
  ),
};

/** No badge text is set under the 13 pt type-caption floor: xs and sm read at 13, md at 14. */
export const TextFloor: Story = {
  render: () => (
    <View className="flex-row flex-wrap items-center gap-3 p-4">
      <Badge size="xs" label="New" />
      <Badge size="sm" label="Live" dot="pulse" />
      <Badge size="md" label="Sold out" tone="danger" />
    </View>
  ),
};

/** Labs (neon): the sports chip, opt-in with variant="neon". Every preset, fill, size and status light. */
export const LabsNeon: Story = {
  name: 'Labs (neon)',
  args: { label: 'Live', variant: 'neon', preset: 'amber', fill: 'solid', size: 'sm', dot: 'pulse', glow: false },
  argTypes: {
    preset: { control: 'inline-radio', options: PRESETS },
    fill: { control: 'inline-radio', options: ['solid', 'outline', 'ghost'] },
    color: { control: 'select', options: [undefined, 'orange', 'royal', 'carolina', 'leaf', 'apple', 'brick', 'white', 'cyan', 'pink'] },
  },
  render: (args) => (
    <View className="gap-5 p-4">
      <Badge {...args} />
      {PRESETS.map((preset) => (
        <View key={preset} className="flex-row flex-wrap items-center gap-3">
          <Badge variant="neon" preset={preset} label={preset[0]!.toUpperCase() + preset.slice(1)} size="md" />
          <Badge variant="neon" preset={preset} label="Outline" fill="outline" />
          <Badge variant="neon" preset={preset} label="Ghost" fill="ghost" />
          <Badge variant="neon" preset={preset} label="On air" dot="pulse" />
          <Badge variant="neon" preset={preset} label="New" size="xs" glow />
        </View>
      ))}
    </View>
  ),
};
