import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { View } from './tw';
import { Text } from './Text';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';

const VARIANTS = ['cornerCut', 'primary', 'accent', 'outline', 'ghost', 'danger', 'cta', 'neon'] as const;

const meta = {
  title: 'UI/Button',
  component: Button,
  args: { title: 'Add to bag', onPress: () => {} },
  argTypes: {
    variant: { control: 'select', options: [undefined, ...VARIANTS] },
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
    corner: { control: 'inline-radio', options: ['top-left', 'top-right', 'bottom-right', 'bottom-left', 'all'] },
    glow: { control: 'inline-radio', options: [false, 'low', 'medium', 'high'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No props: the solid corner-cut face in Amber orange. */
export const Primary: Story = {};
/** accent: the preset's second tone (royal in Amber). */
export const Accent: Story = { args: { variant: 'accent', title: 'Get started' } };
/** outline: night face behind a tone border. */
export const Outline: Story = { args: { variant: 'outline', title: 'Cancel' } };
/** ghost: no frame, tone label, soft tone tint on hover. */
export const Ghost: Story = { args: { variant: 'ghost', title: 'Skip for now' } };
/** danger: always apple. */
export const Danger: Story = { args: { variant: 'danger', title: 'Remove' } };
/**
 * The screen's one call to action: brand orange in both schemes with the
 * `on-cta` label. Tone and preset are ignored. Shown full width, as M02-M07 use it.
 */
export const Cta: Story = {
  render: () => (
    <View className="max-w-content-form gap-3 bg-bg p-4">
      <Button variant="cta" size="lg" fullWidth title="Get started" onPress={() => {}} />
      <Button variant="cta" size="lg" fullWidth title="Sending" loading onPress={() => {}} />
      <Button variant="cta" size="lg" fullWidth title="Continue" disabled onPress={() => {}} />
    </View>
  ),
};

/** Unavailable: no tone, no depth plate, muted label. */
export const Disabled: Story = { args: { disabled: true } };
export const Loading: Story = { args: { loading: true, title: 'Saving' } };
export const Sizes: Story = {
  render: () => (
    <View className="flex-row flex-wrap items-end gap-4 p-4">
      <Button title="Small" size="sm" onPress={() => {}} />
      <Button title="Medium" size="md" onPress={() => {}} />
      <Button title="Large" size="lg" onPress={() => {}} />
    </View>
  ),
};

/**
 * Ghost has no frame, so its hit area is its whole size. Every ghost size is
 * at least 44 pt tall (48 dp on Android): `sm` keeps its tighter padding but
 * not a shorter target.
 */
export const GhostSizes: Story = {
  render: () => (
    <View className="flex-row flex-wrap items-center gap-4 p-4">
      <Button variant="ghost" title="Small" size="sm" onPress={() => {}} className="outline outline-1 outline-border" />
      <Button variant="ghost" title="Medium" size="md" onPress={() => {}} className="outline outline-1 outline-border" />
      <Button variant="ghost" title="Large" size="lg" onPress={() => {}} className="outline outline-1 outline-border" />
    </View>
  ),
};

/**
 * Full-width buttons wrap their label instead of clipping it: at large text
 * sizes "Already a member? Sign in" no longer fits one line on a small phone.
 * Shown in a 220 pt column, the narrowest a full-width action gets.
 */
export const FullWidthWraps: Story = {
  render: () => (
    <View className="w-[220px] gap-3 p-4">
      <Button fullWidth size="lg" title="Already a member? Sign in" onPress={() => {}} />
      <Button fullWidth size="lg" variant="outline" title="Already a member? Sign in" onPress={() => {}} />
      <Button fullWidth size="lg" variant="ghost" title="Already a member? Sign in" onPress={() => {}} />
    </View>
  ),
};

/** The `cornerCut` alias still renders the default; every control is live. */
export const CornerCut: Story = {
  args: { variant: 'cornerCut', preset: 'amber', corner: 'bottom-right', glow: false },
};

/** One default button per preset, plus disabled and loading. */
export const CornerCutPresets: Story = {
  render: () => (
    <View className="flex-row flex-wrap gap-4 p-4">
      {PRESETS.map((d) => (
        <Button key={d} preset={d} title={PRESET_NAME[d]} glow={d === 'azure' ? 'medium' : false} onPress={() => {}} />
      ))}
      <Button title="Locked" disabled onPress={() => {}} />
      <Button title="Saving" loading onPress={() => {}} />
    </View>
  ),
};

/** Every legacy variant name in every preset, on night and on a light page. */
export const VariantShowcase: Story = {
  render: () => (
    <View className="gap-6 p-4">
      {PRESETS.map((d) => (
        <View key={d} className="gap-2">
          <Text className="font-display text-sm text-text-muted">{PRESET_NAME[d]}</Text>
          <View className="flex-row flex-wrap items-center gap-3">
            <Button preset={d} title="Default" onPress={() => {}} />
            <Button preset={d} variant="accent" title="Accent" onPress={() => {}} />
            <Button preset={d} variant="outline" title="Outline" onPress={() => {}} />
            <Button preset={d} variant="ghost" title="Ghost" onPress={() => {}} />
            <Button preset={d} variant="danger" title="Danger" onPress={() => {}} />
            <Button preset={d} title="Disabled" disabled onPress={() => {}} />
          </View>
        </View>
      ))}
      <View className="scheme-light gap-3 bg-ink-50 p-4">
        <Text className="font-display text-sm text-ink-950">On a light page</Text>
        <View className="flex-row flex-wrap items-center gap-3">
          <Button title="Default" onPress={() => {}} />
          <Button variant="outline" title="Outline" onPress={() => {}} />
          <Button title="Disabled" disabled onPress={() => {}} />
        </View>
      </View>
    </View>
  ),
};

/**
 * Ghost labels sit straight on the page, so every tone draws its themed
 * `tone-*-text` step: the night step on night, a darker one on light. Shown
 * on the page and on the sunken surface (the darker light background).
 */
export const GhostTones: Story = {
  render: () => (
    <View className="gap-4 p-4">
      {(['bg-bg', 'bg-surface-sunken'] as const).map((surface) => (
        <View key={surface} className={`flex-row flex-wrap items-center gap-2 p-2 ${surface}`}>
          {CONTROL_TONES.map((t) => (
            <Button key={t} tone={t} variant="ghost" title={t} onPress={() => {}} />
          ))}
          <Button variant="ghost" title="disabled" disabled onPress={() => {}} />
        </View>
      ))}
    </View>
  ),
};

/** Callers that pass flex classes: Cancel + Create share a row (BookingForm), and a full-width CTA. */
export const InLayout: Story = {
  render: () => (
    <View className="max-w-content-form gap-4 p-4">
      <View className="flex-row gap-3">
        <Button variant="outline" title="Cancel" onPress={() => {}} className="flex-1" />
        <Button title="Create booking" onPress={() => {}} className="flex-[2]" />
      </View>
      <Button title="Book appointment" fullWidth onPress={() => {}} />
      <Button title="Book appointment" className="w-full" onPress={() => {}} />
    </View>
  ),
};

/** Rounding is opt-in: `rounded` swaps the corner cut for rounded-soft corners. */
export const Rounded: Story = {
  args: { title: 'Rounded' },
  render: () => (
    <View className="flex-row flex-wrap gap-4 bg-ink-950 p-6">
      <Button title="Square (default)" />
      <Button title="Rounded" rounded />
      <Button title="Rounded outline" variant="outline" rounded />
    </View>
  ),
};
