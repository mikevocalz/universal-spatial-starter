import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { View } from './tw';
import { Text } from './Text';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { check } from './story-assert';

const LOOKS = ['solid', 'outline', 'ghost'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;

const meta = {
  parameters: { a11y: { test: 'error' } },
  title: 'UI/Button',
  component: Button,
  args: { title: 'Add to bag', onPress: () => {} },
  argTypes: {
    variant: { control: 'inline-radio', options: LOOKS },
    size: { control: 'inline-radio', options: SIZES },
    destructive: { control: 'boolean' },
    disabled: { control: 'boolean' },
    loading: { control: 'boolean' },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The default: solid, md. Solid is the CTA colour, so a view has one. */
export const Solid: Story = {};
/** Secondary actions: a `border-strong` edge, `text` label. */
export const Outline: Story = { args: { variant: 'outline', title: 'Save for later' } };
/** Tertiary actions in toolbars and rows: no edge until hover or press. */
export const Ghost: Story = { args: { variant: 'ghost', title: 'Skip for now' } };

/** Every look at every size. One height per size: sm 36, md 44, lg 48 px, on one baseline per row. */
export const LooksBySize: Story = {
  render: () => (
    <View className="gap-4 bg-bg p-6">
      {SIZES.map((size) => (
        <View key={size} className="flex-row flex-wrap items-center gap-3">
          <Text className="w-8 text-sm text-text-muted">{size}</Text>
          {LOOKS.map((variant) => (
            <Button key={variant} variant={variant} size={size} title={variant === 'solid' ? 'Add to bag' : variant === 'outline' ? 'Save' : 'Details'} onPress={() => {}} />
          ))}
        </View>
      ))}
    </View>
  ),
  play: ({ canvasElement }) => {
    const rows = Array.from(canvasElement.querySelectorAll<HTMLElement>('[role="button"], button'));
    check(rows.length === 9, `expected 9 buttons, found ${rows.length}`);
    // One height per size, whatever the look.
    for (let i = 0; i < 3; i++) {
      const heights = new Set(rows.slice(i * 3, i * 3 + 3).map((b) => Math.round(b.getBoundingClientRect().height)));
      check(heights.size === 1, `size row ${SIZES[i]} has mixed heights: ${[...heights].join(', ')}`);
    }
    const radius = getComputedStyle(rows[0]!).borderTopLeftRadius;
    check(radius === '8px', `control radius is ${radius}, expected 8px`);
  },
};

/** Default, disabled, loading and destructive for each look. */
export const States: Story = {
  render: () => (
    <View className="gap-4 bg-bg p-6">
      {LOOKS.map((variant) => (
        <View key={variant} className="flex-row flex-wrap items-center gap-3">
          <Text className="w-16 text-sm text-text-muted">{variant}</Text>
          <Button variant={variant} title="Default" onPress={() => {}} />
          <Button variant={variant} title="Disabled" disabled onPress={() => {}} />
          <Button variant={variant} title="Saving" loading onPress={() => {}} />
          <Button variant={variant} title="Remove" destructive onPress={() => {}} />
          <Button variant={variant} title="Remove" destructive disabled onPress={() => {}} />
        </View>
      ))}
    </View>
  ),
};

/** Keyboard focus: the one `focus` ring, offset from the face. */
export const Focus: Story = {
  render: () => (
    <View className="flex-row flex-wrap gap-4 bg-bg p-6">
      {LOOKS.map((variant) => <Button key={variant} variant={variant} title={`Focused ${variant}`} onPress={() => {}} />)}
    </View>
  ),
  play: async ({ canvasElement }) => {
    const first = canvasElement.querySelector<HTMLElement>('button, [role="button"]');
    check(first, 'no button rendered');
    first.focus();
    check(document.activeElement === first, 'the button did not take focus');
  },
};

/** The destructive colour on each look (ConfirmDestructive's action, Leave). */
export const Destructive: Story = { args: { destructive: true, title: 'Delete room' } };

/** A loading button keeps its look, shows a spinner in its label colour and takes no presses. */
export const Loading: Story = { args: { loading: true, title: 'Saving' } };

/** Unavailable reads as unavailable: no CTA fill, muted label, no press. */
export const Disabled: Story = { args: { disabled: true } };

/**
 * Full-width buttons wrap their label instead of clipping it (WCAG 1.4.4):
 * shown in a 220 px column, the narrowest a full-width action gets.
 */
export const FullWidthWraps: Story = {
  render: () => (
    <View className="w-[220px] gap-3 bg-bg p-4">
      <Button fullWidth size="lg" title="Already a member? Sign in" onPress={() => {}} />
      <Button fullWidth size="lg" variant="outline" title="Already a member? Sign in" onPress={() => {}} />
      <Button fullWidth size="lg" variant="ghost" title="Already a member? Sign in" onPress={() => {}} />
    </View>
  ),
};

/** Callers that pass flex classes: Cancel and Create share a row, and a full-width CTA. */
export const InLayout: Story = {
  render: () => (
    <View className="max-w-content-form gap-4 bg-bg p-4">
      <View className="flex-row gap-3">
        <Button variant="outline" title="Cancel" onPress={() => {}} className="flex-1" />
        <Button title="Create booking" onPress={() => {}} className="flex-[2]" />
      </View>
      <Button title="Book appointment" fullWidth onPress={() => {}} />
    </View>
  ),
};

/**
 * Labs only: the neon corner cut, opt-in through `cut`. No ATELIER route
 * renders it. `rounded` (default true) softens the cut frame.
 */
export const LabsCut: Story = {
  name: 'Labs (neon) cut',
  render: () => (
    <View className="gap-4 bg-ink-950 p-6">
      <View className="flex-row flex-wrap gap-4">
        {PRESETS.map((d) => (
          <Button key={d} cut preset={d} title={PRESET_NAME[d]} glow={d === 'azure' ? 'medium' : false} onPress={() => {}} />
        ))}
      </View>
      <View className="flex-row flex-wrap gap-4">
        <Button cut="top-left" accent title="Accent voice" onPress={() => {}} />
        <Button cut variant="outline" title="Outline" onPress={() => {}} />
        <Button cut variant="ghost" title="Ghost" onPress={() => {}} />
        <Button cut destructive title="Danger" onPress={() => {}} />
        <Button cut rounded={false} title="Square cut" onPress={() => {}} />
        <Button cut title="Locked" disabled onPress={() => {}} />
      </View>
    </View>
  ),
};
