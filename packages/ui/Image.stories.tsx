import type { Meta, StoryObj } from '@storybook/react-vite';
import { heroImage, productImage, type ImageAsset } from '@acme/assets/images';
import { motifImage } from '@acme/assets/motif';
import { Image, type ImageProps } from './Image';
import { View } from './tw';
import { Text } from './Text';
import { PRESETS, PRESET_NAME } from './preset/presets';

/** Storybook is a web bundle: bundled images arrive as URL objects, never Metro asset ids. */
function src(asset: ImageAsset) {
  if (typeof asset.src === 'number') throw new Error('a Metro asset id reached the web story');
  return asset.src;
}

const LIFESTYLE = productImage('arc-sofa', 'lifestyle');
const PACKSHOT = productImage('form-lounge-chair', 'packshot');

const meta = {
  title: 'UI/Image',
  component: Image,
  args: { src: src(LIFESTYLE), alt: 'Arc sofa in a living room' },
} satisfies Meta<typeof Image>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The default: unframed, the media radius (10px), the picture clipped to it. */
export const Fill: Story = {
  render: () => (
    <View className="p-4">
      <Image
        src={src(LIFESTYLE)}
        alt="Arc sofa in a living room"
        placeholder="blur"
        blurDataURL={LIFESTYLE.placeholder}
        unoptimized
        className="aspect-[3/2] w-full max-w-md"
        sizes="448px"
      />
    </View>
  ),
};

/** The opt-in keyline-and-plate frame in each preset, and a fixed-size image. */
export const Presets: Story = {
  argTypes: { preset: { control: 'inline-radio', options: PRESETS } },
  render: () => (
    <View className="gap-6 p-4">
      <View className="flex-row flex-wrap gap-5">
        {PRESETS.map((d) => (
          <View key={d} className="gap-2">
            <Image src={src(PACKSHOT)} alt={`Form lounge chair, ${PRESET_NAME[d]} frame`} unoptimized framed preset={d} className="h-48 w-40" sizes="160px" />
            <Text tone="muted">{PRESET_NAME[d]}</Text>
          </View>
        ))}
      </View>
      <View className="flex-row flex-wrap items-start gap-5">
        <Image src={src(PACKSHOT)} alt="Form lounge chair, fixed size" unoptimized width={160} height={200} />
      </View>
    </View>
  ),
};

/**
 * Loading (the blurred preview before decode), populated, framed, and the
 * labs-only square corner. An image has no empty or error state of its own:
 * a missing photo is the caller's empty state.
 */
export const States: Story = {
  render: () => (
    <View className="flex-row flex-wrap items-start gap-5 p-4">
      <View className="gap-2">
        <Image src={LIFESTYLE.placeholder} alt="Arc sofa, loading preview" unoptimized className="aspect-[3/2] w-60" sizes="240px" />
        <Text tone="muted">Loading: blurred preview</Text>
      </View>
      <View className="gap-2">
        <Image src={src(heroImage('home-hero'))} alt="Living room in late daylight" placeholder="blur" blurDataURL={heroImage('home-hero').placeholder} unoptimized className="aspect-video w-60" sizes="240px" />
        <Text tone="muted">Populated, 16:9 hero</Text>
      </View>
      <View className="gap-2">
        <Image src={src(PACKSHOT)} alt="Form lounge chair, framed" unoptimized framed className="aspect-[4/5] w-48" sizes="192px" />
        <Text tone="muted">framed</Text>
      </View>
      <View className="gap-2">
        <Image src={src(PACKSHOT)} alt="Form lounge chair, square corner" unoptimized rounded={false} className="aspect-[4/5] w-48" sizes="192px" />
        <Text tone="muted">Labs only: rounded={'{false}'}</Text>
      </View>
    </View>
  ),
};

const STUDIO = motifImage('studio-plus');

/**
 * `darkSrc`: the same art painted for each scheme (the Plainsawn `studio-plus`
 * motif). Web renders both and CSS shows the one for the scheme in force, so
 * the Theme toolbar swaps it with no flash; native picks by Appearance.
 */
export const SchemeArt: Story = {
  render: () => (
    <View className="max-w-xl p-4">
      <View className="w-full" style={{ aspectRatio: STUDIO.width / STUDIO.height }}>
        <Image src={STUDIO.light as ImageProps['src']} darkSrc={STUDIO.dark as ImageProps['src']} alt="" unoptimized className="h-full w-full" sizes="36rem" />
      </View>
    </View>
  ),
};
