import type { Meta, StoryObj } from '@storybook/react-vite';
import { EmptyState } from './EmptyState';
import { Button } from './Button';
import { View } from './tw';
import { Calendar, Users } from './icons';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { Photo } from './Photo';
import { swatchImage } from '@acme/assets/images';
import { motifImage } from '@acme/assets/motif';

const meta = {
  title: 'UI/EmptyState',
  component: EmptyState,
  args: {
    icon: <Calendar size={30} className="text-text-muted" />,
    title: 'Nothing here yet',
  },
} satisfies Meta<typeof EmptyState>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Basic: Story = {
  argTypes: {
    preset: { control: 'inline-radio', options: PRESETS },
    tone: { control: 'select', options: [undefined, 'orange', 'royal', 'carolina', 'leaf', 'apple', 'brick'] },
  },
};
export const WithAction: Story = {
  args: {
    description: 'Content appears here once it has been added.',
    action: <Button title="Refresh" variant="outline" size="sm" onPress={() => {}} />,
  },
};

/** Labs only: `preset` opts into the tone tile on a night skyline, one per preset. ATELIER routes leave it out. */
export const Presets: Story = {
  render: () => (
    <View className="gap-2 md:flex-row md:flex-wrap">
      {PRESETS.map((d) => (
        <EmptyState
          key={d}
          preset={d}
          icon={<Users size={30} className="text-text-muted" />}
          title={`${PRESET_NAME[d]}: no staff yet`}
          description="Add someone to the studio to see them here."
        />
      ))}
    </View>
  ),
};

/**
 * `illustration` replaces the icon tile and skyline. The caller owns the
 * art's accessible name: here a catalog photograph with its alt text.
 */
export const WithIllustration: Story = {
  args: {
    icon: undefined,
    illustration: (
      <Photo image={swatchImage('travertine')} alt="Travertine, the stone the showroom floor is cut from" className="aspect-[3/2] w-full max-w-xs" sizes="320px" />
    ),
    title: 'Your wishlist is empty',
    description: 'Save a piece from its page to find it here.',
  },
};

/**
 * No icon and no art (the art is still to come): the slot renders nothing
 * and the state starts at its title, with no gap above it.
 */
export const WithoutIllustration: Story = {
  args: {
    icon: undefined,
    title: 'This request has expired',
    description: 'Ask again and we will send a new link.',
    action: <Button title="Ask again" size="md" onPress={() => {}} />,
  },
};

/** States: empty (the component's only job), with and without an action, and on a night section. Loading and error belong to LoadingSkeleton and Banner. */
export const States: Story = {
  render: () => (
    <View className="gap-6 md:flex-row md:flex-wrap">
      <EmptyState icon={<Calendar size={30} />} title="No consultations booked" />
      <EmptyState
        icon={<Users size={30} />}
        title="No staff yet"
        description="Add someone to the studio to see them here."
        action={<Button title="Add staff" variant="outline" size="sm" onPress={() => {}} />}
      />
      <View className="scheme-dark rounded-surface bg-bg">
        <EmptyState icon={<Calendar size={30} />} title="Nothing scheduled this week" />
      </View>
    </View>
  ),
};

/**
 * The `art` slot with the Plainsawn `empty` motif: one PNG per scheme, swapped
 * by the scheme in force (switch the Theme toolbar). Copy is the wishlist's
 * empty state. Decorative: the art has no accessible name.
 */
export const WithSchemeArt: Story = {
  render: () => (
    <View className="max-w-2xl p-4">
      <EmptyState art={motifImage('empty')} title="Nothing saved yet" description="Save a piece from its page to find it here." />
    </View>
  ),
};
