import type { Meta, StoryObj } from '@storybook/react-vite';
import { heroImage } from '@acme/assets/images';
import { Avatar } from './Avatar';
import { Text } from './Text';
import { View } from './tw';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { AVATAR_GRADIENTS } from './avatar-look';

// The showroom team's account picture: a bundled photo, so captures need no network.
const SHOWROOM = heroImage('showroom-hero');
// Vite resolves an image import to its URL string; Next resolves it to StaticImageData.
const RAW = SHOWROOM.src as number | string | { readonly src: string };
if (typeof RAW === 'number') throw new Error('a Metro asset id reached the web story');
const PHOTO = typeof RAW === 'string' ? RAW : RAW.src;
const SIZES = ['sm', 'md', 'lg', 'xl'] as const;

const meta = {
  title: 'UI/Avatar',
  component: Avatar,
  args: { name: 'Maya Rodriguez' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['cornerCut', 'neon', 'bracket'] },
    gradient: { control: 'inline-radio', options: Object.keys(AVATAR_GRADIENTS) },
    size: { control: 'inline-radio', options: SIZES },
    rounded: { control: 'boolean' },
  },
} satisfies Meta<typeof Avatar>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The default: a gradient circle with night initials. */
export const Default: Story = {
  render: (args) => (
    <View className="gap-6 bg-ink-950 p-6">
      <Avatar {...args} size={args.size ?? 'lg'} />
      <View className="flex-row items-end gap-3">
        {SIZES.map((size) => <Avatar key={size} name="Maya Rodriguez" size={size} />)}
      </View>
    </View>
  ),
};

/** Gradient presets, a custom token pair, and NeonBlade's original cyan to magenta. */
export const Gradients: Story = {
  render: () => (
    <View className="gap-4 bg-ink-950 p-6">
      {(Object.keys(AVATAR_GRADIENTS) as (keyof typeof AVATAR_GRADIENTS)[]).map((g) => (
        <View key={g} className="flex-row items-center gap-4">
          <Avatar name="Kira Nakamura" gradient={g} size="lg" />
          <Text className="text-ink-200">{g}</Text>
        </View>
      ))}
      <View className="flex-row items-center gap-4">
        <Avatar name="Zane Holloway" gradient={['leaf', 'carolina']} size="lg" />
        <Text className="text-ink-200">{"['leaf', 'carolina']"}</Text>
      </View>
    </View>
  ),
};

/** Photos fill the same circle; without one the initials show. */
export const WithImage: Story = {
  render: () => (
    <View className="flex-row items-end gap-3 bg-ink-950 p-6">
      {SIZES.map((size) => <Avatar key={size} name="ATELIER showroom" imageUri={PHOTO} size={size} />)}
      <Avatar name="Fallback Initials" size="xl" />
    </View>
  ),
};

const USERS = [
  { name: 'Kira Nakamura', email: 'kira@example.com' },
  { name: 'Zane Holloway', email: 'zane@example.com' },
  { name: 'Lyra Chen', email: 'lyra@example.com' },
  { name: 'Axel Reeves', email: 'axel@example.com' },
] as const;

/** NeonBlade's data-table user column: tile, then name over email. */
export const UserList: Story = {
  render: () => (
    <View className="flex-row flex-wrap gap-10 bg-ink-950 p-6">
      {(['skyline', 'neonblade'] as const).map((g) => (
        <View key={g} className="gap-4">
          {USERS.map((u) => (
            <View key={u.name} className="flex-row items-center gap-3">
              <Avatar name={u.name} gradient={g} />
              <View className="gap-0.5">
                <Text className="font-semibold text-ink-50">{u.name}</Text>
                <Text className="text-sm text-ink-300">{u.email}</Text>
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  ),
};

/** The opt-in bracket look: ring colour by preset, plus the `md:h-11 md:w-11` override the split layout passes. */
export const Bracket: Story = {
  args: { variant: 'bracket' },
  argTypes: {
    preset: { control: 'inline-radio', options: PRESETS },
    tone: { control: 'select', options: [undefined, 'orange', 'royal', 'carolina', 'leaf', 'apple', 'brick'] },
  },
  render: (args) => (
    <View className="gap-4 p-4">
      <Avatar {...args} />
      <View className="flex-row flex-wrap items-end gap-3">
        {PRESETS.map((d) => <Avatar key={d} variant="bracket" name={PRESET_NAME[d]} preset={d} size="lg" />)}
        <Avatar variant="bracket" name="Apple Tone" tone="apple" size="lg" />
        <Avatar variant="bracket" name="ATELIER showroom" imageUri={PHOTO} size="lg" />
      </View>
      <View className="flex-row items-center gap-2">
        <Avatar size="sm" className="md:h-11 md:w-11" name="Row Override" />
        <Text>Row override: sm, md:h-11</Text>
      </View>
    </View>
  ),
};

/** Round is the default; `rounded={false}` is the square tile (corner cut or brackets), kept for the labs routes only. */
export const Rounded: Story = {
  render: () => (
    <View className="flex-row gap-4 bg-ink-950 p-6">
      <Avatar name="Maya Rodriguez" size="lg" />
      <Avatar name="Maya Rodriguez" variant="bracket" size="lg" />
      <Avatar name="Maya Rodriguez" size="lg" rounded={false} />
      <Avatar name="Maya Rodriguez" variant="bracket" size="lg" rounded={false} />
    </View>
  ),
};

/**
 * Initials, a photo, and the bracket look at every size. Avatar has no
 * loading or error state: an image that fails to load leaves the gradient,
 * and LoadingSkeleton's avatar block stands in while a profile loads.
 */
export const States: Story = {
  render: () => (
    <View className="gap-4 p-6">
      <View className="flex-row items-end gap-3">
        {SIZES.map((size) => <Avatar key={size} name="Kira Nakamura" size={size} />)}
      </View>
      <View className="flex-row items-end gap-3">
        {SIZES.map((size) => <Avatar key={size} name="ATELIER showroom" imageUri={PHOTO} size={size} />)}
      </View>
      <View className="flex-row items-end gap-3">
        {SIZES.map((size) => <Avatar key={size} name="Zane Holloway" variant="bracket" size={size} />)}
      </View>
    </View>
  ),
};
