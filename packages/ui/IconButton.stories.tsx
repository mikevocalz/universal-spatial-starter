import type { Meta, StoryObj } from '@storybook/react-vite';
import { IconButton } from './IconButton';
import { Button } from './Button';
import { View } from './tw';
import { Text } from './Text';
import { ChevronLeft, ChevronRight, Settings, Trash2, X } from './icons';
import { PRESETS } from './preset/presets';
import { check } from './story-assert';

const LOOKS = ['solid', 'outline', 'ghost'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;

const meta = {
  title: 'UI/IconButton',
  component: IconButton,
  // No colour class on the icon: it takes the face's label colour (currentColor).
  args: { icon: <Settings size={20} strokeWidth={2} />, 'aria-label': 'Settings', variant: 'outline' },
  argTypes: {
    variant: { control: 'inline-radio', options: LOOKS },
    size: { control: 'inline-radio', options: SIZES },
    destructive: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
} satisfies Meta<typeof IconButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Every look at every size: squares of Button's heights, beside a Button of the same size. */
export const LooksBySize: Story = {
  render: () => (
    <View className="gap-4 bg-bg p-6">
      {SIZES.map((size) => (
        <View key={size} className="flex-row flex-wrap items-center gap-3">
          <Text className="w-8 text-sm text-text-muted">{size}</Text>
          {LOOKS.map((variant) => (
            <IconButton key={variant} variant={variant} size={size} aria-label={`Settings, ${variant}`} icon={<Settings size={size === 'sm' ? 16 : 20} />} />
          ))}
          <Button variant="outline" size={size} title="Same height" onPress={() => {}} />
        </View>
      ))}
    </View>
  ),
  play: ({ canvasElement }) => {
    const all = Array.from(canvasElement.querySelectorAll<HTMLElement>('button, [role="button"]'));
    check(all.length === 12, `expected 12 controls, found ${all.length}`);
    for (let i = 0; i < 3; i++) {
      const heights = new Set(all.slice(i * 4, i * 4 + 4).map((b) => Math.round(b.getBoundingClientRect().height)));
      check(heights.size === 1, `size ${SIZES[i]} mixes heights: ${[...heights].join(', ')}`);
    }
  },
};

/** Default, disabled and destructive for each look. */
export const States: Story = {
  render: () => (
    <View className="gap-4 bg-bg p-6">
      {LOOKS.map((variant) => (
        <View key={variant} className="flex-row items-center gap-3">
          <Text className="w-16 text-sm text-text-muted">{variant}</Text>
          <IconButton variant={variant} aria-label="Settings" icon={<Settings size={20} />} />
          <IconButton variant={variant} aria-label="Settings, unavailable" disabled icon={<Settings size={20} />} />
          <IconButton variant={variant} aria-label="Delete" destructive icon={<Trash2 size={20} />} />
        </View>
      ))}
    </View>
  ),
};

/** Keyboard focus: the same `focus` ring as Button. */
export const Focus: Story = {
  play: ({ canvasElement }) => {
    const button = canvasElement.querySelector<HTMLElement>('button, [role="button"]');
    check(button, 'no button rendered');
    button.focus();
    check(document.activeElement === button, 'the icon button did not take focus');
  },
};

/** Ghost in a nav bar (DetailNavbar, MiniCalendar): the caller's muted icon keeps its own colour. */
export const GhostNavBar: Story = {
  render: () => (
    <View className="max-w-content-form flex-row items-center gap-2 rounded-lg border border-border bg-surface-raised p-1">
      <IconButton variant="ghost" size="sm" aria-label="Previous month" icon={<ChevronLeft className="text-text-muted" />} />
      <Text className="flex-1 text-center font-display text-sm text-text">October 2026</Text>
      <IconButton variant="ghost" size="sm" aria-label="Next month" icon={<ChevronRight className="text-text-muted" />} />
      <IconButton variant="ghost" size="sm" aria-label="Close" icon={<X className="text-text-muted" />} />
    </View>
  ),
};

/** Labs only: the neon corner-cut tile, opt-in through `cut`. */
export const LabsCut: Story = {
  name: 'Labs (neon) cut',
  render: () => (
    <View className="flex-row flex-wrap gap-4 bg-ink-950 p-6">
      {PRESETS.map((d) => (
        <IconButton key={d} cut preset={d} aria-label={`Settings, ${d}`} icon={<Settings size={20} />} />
      ))}
      <IconButton cut variant="outline" aria-label="Settings, outline" icon={<Settings size={20} />} />
      <IconButton cut variant="ghost" aria-label="Settings, ghost" icon={<Settings size={20} />} />
      <IconButton cut rounded={false} aria-label="Settings, square cut" icon={<Settings size={20} />} />
      <IconButton cut disabled aria-label="Settings, unavailable" icon={<Settings size={20} />} />
    </View>
  ),
};
