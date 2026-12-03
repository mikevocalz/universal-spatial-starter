import type { Meta, StoryObj } from '@storybook/react-vite';
import { heroImage } from '@acme/assets/images';
import { Avatar } from './Avatar';
import { Text } from './Text';
import { View } from './tw';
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
    variant: { control: 'inline-radio', options: ['plain', 'cornerCut', 'neon', 'bracket'] },
    gradient: { control: 'inline-radio', options: Object.keys(AVATAR_GRADIENTS) },
    size: { control: 'inline-radio', options: SIZES },
    rounded: { control: 'boolean' },
  },
} satisfies Meta<typeof Avatar>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The default: initials on the sunken surface, in every size. */
export const Default: Story = {
  render: (args) => (
    <View className="gap-6 p-6">
      <Avatar {...args} size={args.size ?? 'lg'} />
      <View className="flex-row items-end gap-3">
        {SIZES.map((size) => <Avatar key={size} name="Maya Rodriguez" size={size} />)}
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

/** A user column on the default look: avatar, then name over email. */
export const UserList: Story = {
  render: () => (
    <View className="gap-4 p-6">
      {USERS.map((u) => (
        <View key={u.name} className="flex-row items-center gap-3">
          <Avatar name={u.name} />
          <View className="gap-0.5">
            <Text className="font-semibold text-text">{u.name}</Text>
            <Text className="text-sm text-text-muted">{u.email}</Text>
          </View>
        </View>
      ))}
    </View>
  ),
};

/**
 * Labs only: the NeonBlade looks, each opt-in. `gradient` (or
 * `variant="cornerCut"`) is the gradient tile, `variant="bracket"` the night
 * tile ringed in the preset tone; `rounded={false}` squares either. ATELIER
 * routes use the default.
 */
export const Labs: Story = {
  render: () => (
    <View className="flex-row flex-wrap gap-4 bg-ink-950 p-6">
      <Avatar name="Kira Nakamura" gradient="skyline" size="lg" />
      <Avatar name="Kira Nakamura" gradient="neonblade" size="lg" />
      <Avatar name="Maya Rodriguez" variant="bracket" preset="cobalt" size="lg" />
      <Avatar name="Maya Rodriguez" variant="bracket" size="lg" />
      <Avatar name="Maya Rodriguez" variant="cornerCut" size="lg" rounded={false} />
      <Avatar name="Maya Rodriguez" variant="bracket" size="lg" rounded={false} />
    </View>
  ),
};

/**
 * Initials and a photo at every size on the default look. Avatar has no
 * loading or error state: an image that fails to load leaves the initials'
 * ground, and LoadingSkeleton's avatar block stands in while a profile loads.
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
    </View>
  ),
};
