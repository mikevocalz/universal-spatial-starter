import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge';
import { View } from './tw';
import { PRESETS } from './preset/presets';

const meta = { title: 'UI/Badge', component: Badge, args: { label: 'Badge' } } satisfies Meta<typeof Badge>;
export default meta;
type Story = StoryObj<typeof meta>;

/** No props renders the preset chip; the legacy semantic tones map onto brand tones. */
export const Tones: Story = {
  args: { label: 'Booking' },
  argTypes: {
    preset: { control: 'inline-radio', options: PRESETS },
    tone: { control: 'select', options: [undefined, 'neutral', 'primary', 'accent', 'success', 'info', 'inverse', 'danger'] },
  },
  render: (args) => (
    <View className="gap-4 p-4">
      <Badge {...args} />
      <View className="flex-row flex-wrap gap-3">
        <Badge label="Neutral" tone="neutral" />
        <Badge label="Primary" tone="primary" />
        <Badge label="Accent" tone="accent" />
        <Badge label="Success" tone="success" />
        <Badge label="Info" tone="info" />
        <Badge label="Inverse" tone="inverse" />
        <Badge label="Danger" tone="danger" />
      </View>
    </View>
  ),
};

/** Every preset, fill, size and status light. */
export const Neon: Story = {
  args: { label: 'Live', preset: 'amber', fill: 'solid', size: 'sm', shape: 'rectangle', dot: 'pulse', glow: false },
  argTypes: {
    preset: { control: 'inline-radio', options: PRESETS },
    fill: { control: 'inline-radio', options: ['solid', 'outline', 'ghost'] },
    size: { control: 'inline-radio', options: ['xs', 'sm', 'md'] },
    shape: { control: 'inline-radio', options: ['pill', 'rectangle'] },
    dot: { control: 'inline-radio', options: ['none', 'solid', 'pulse', 'flicker'] },
    color: { control: 'select', options: [undefined, 'orange', 'royal', 'carolina', 'leaf', 'apple', 'brick', 'white', 'cyan', 'pink'] },
  },
  render: (args) => (
    <View className="gap-5 p-4">
      <Badge {...args} />
      {PRESETS.map((preset) => (
        <View key={preset} className="flex-row flex-wrap items-center gap-3">
          <Badge preset={preset} label={preset === 'azure' ? 'Azure' : preset[0]!.toUpperCase() + preset.slice(1)} size="md" />
          <Badge preset={preset} label="Outline" fill="outline" />
          <Badge preset={preset} label="Ghost" fill="ghost" />
          <Badge preset={preset} label="On air" dot="pulse" shape="rectangle" />
          <Badge preset={preset} label="New" size="xs" glow />
        </View>
      ))}
    </View>
  ),
};

/** Rounding is opt-in: `rounded` (or shape="pill") makes the chip a pill. */
export const Rounded: Story = {
  args: { label: 'Rounded' },
  render: () => (
    <View className="flex-row gap-3 bg-ink-950 p-6">
      <Badge label="Square (default)" />
      <Badge label="Pill" rounded />
    </View>
  ),
};

/**
 * `tone="neutral"`: a quiet status chip that follows the scheme, secondary
 * text on the sunken surface (stone-700 on stone-100 in light, silver on
 * night). Every size, on the page and on the raised surface.
 */
export const Neutral: Story = {
  render: () => (
    <View className="gap-3 p-4">
      {(['bg-bg', 'bg-surface-raised'] as const).map((surface) => (
        <View key={surface} className={`flex-row flex-wrap items-center gap-3 p-3 ${surface}`}>
          <Badge tone="neutral" size="xs" label="Waiting for a grown-up" />
          <Badge tone="neutral" size="sm" label="Waiting for a grown-up" />
          <Badge tone="neutral" size="md" label="Waiting for a grown-up" dot="solid" />
        </View>
      ))}
    </View>
  ),
};

/** No chip text is set under the 13 pt type-caption floor: xs and sm read at 13, md at 14. */
export const TextFloor: Story = {
  render: () => (
    <View className="flex-row flex-wrap items-center gap-3 p-4">
      <Badge size="xs" label="New" />
      <Badge size="sm" label="Live" dot="pulse" />
      <Badge size="md" label="Sold out" color="apple" />
    </View>
  ),
};
