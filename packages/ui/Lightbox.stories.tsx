import type { Meta, StoryObj } from '@storybook/react-vite';
import { heroImage, productImage, type ImageAsset } from '@acme/assets/images';
import { until } from './story-assert';
import { Lightbox } from './Lightbox';
import { Button } from './Button';
import { Image } from './Image';
import { Pressable, View } from './tw';
import { create } from 'zustand';
import { useInstanceStore, useStore } from './use-instance-store';

// Story state — zustand always (repo rule).
const useLightboxStory = create<{
  open: boolean; index: number;
  openAt: (index: number) => void; close: () => void;
}>((set) => ({
  open: false, index: 0,
  openAt: (index) => set({ open: true, index }),
  close: () => set({ open: false }),
}));

const ASSETS = [
  productImage('arc-sofa', 'lifestyle'),
  productImage('terra-dining-table', 'lifestyle'),
  productImage('drift-daybed', 'lifestyle'),
];
// Vite resolves an image import to its URL string; Next resolves it to StaticImageData.
const url = (asset: ImageAsset) => {
  const raw = asset.src as number | string | { readonly src: string };
  if (typeof raw === 'number') throw new Error('a Metro asset id reached the web story');
  return typeof raw === 'string' ? raw : raw.src;
};
const URLS = ASSETS.map(url);
// With its pixel size the frame takes the photo's proportions and the picture itself rounds.
const IMAGES = ASSETS.map((asset) => ({ src: url(asset), width: asset.width, height: asset.height }));

const meta = {
  title: 'UI/Lightbox',
  component: Lightbox,
  args: { images: IMAGES, open: false, onClose: () => {} },
} satisfies Meta<typeof Lightbox>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Gallery: Story = {
  render: function Render() {
    const { open, index, openAt, close } = useLightboxStory();
    return (
      <View className="gap-4 p-4">
        <View className="flex-row gap-3">
          {URLS.map((uri, i) => (
            <Pressable
              key={uri}
              aria-label={`Open image ${i + 1}`}
              onPress={() => openAt(i)}
              className="transition-opacity duration-fast hover:opacity-90 active:opacity-80"
            >
              <Image
                src={uri}
                alt={`Thumbnail ${i + 1}`}
                unoptimized
                className="h-24 w-32"
                sizes="128px"
              />
            </Pressable>
          ))}
        </View>
        <Button title="Open lightbox" variant="outline" size="sm" onPress={() => openAt(0)} />
        <Lightbox images={IMAGES} initialIndex={index} open={open} onClose={close} />
      </View>
    );
  },
};

/**
 * Open on the second image: the accent pip and counter on a raised plate, raised control tiles, the
 * photo in a frame at the large-surface radius. Close, Escape
 * and the Android back button flip the story's own `open`; a pinned
 * `open: true` with a no-op onClose would never close.
 */
export const Open: Story = {
  args: { images: IMAGES, initialIndex: 1, open: true },
  play: async ({ canvasElement, userEvent }) => {
    // The dialog is portalled outside the story canvas.
    const body = canvasElement.ownerDocument.body;
    await until(() => body.innerText.includes('2 / 3'), 'Expected the second photo');
    await userEvent.keyboard('{ArrowRight}');
    await until(() => body.innerText.includes('3 / 3'), 'Expected the last photo');
    await userEvent.keyboard('{ArrowLeft}');
    await until(() => body.innerText.includes('2 / 3'), 'Expected the second photo');
  },
  render: function Render(args) {
    const store = useInstanceStore(() => ({ open: args.open }));
    const open = useStore(store, (s) => s.open);
    return (
      <View className="items-start p-4">
        <Button title="Open lightbox" variant="outline" size="sm" onPress={() => store.setState({ open: true })} />
        <Lightbox
          {...args}
          open={open}
          onClose={() => {
            args.onClose();
            store.setState({ open: false });
          }}
        />
      </View>
    );
  },
};

/**
 * A single image: no arrows, pips or counter. With no images the Lightbox
 * renders nothing, so it has no empty, loading or error state to show.
 */
export const SingleImage: Story = {
  args: { images: [url(heroImage('showroom-hero'))], open: true },
  render: function Render(args) {
    const store = useInstanceStore(() => ({ open: args.open }));
    const open = useStore(store, (s) => s.open);
    return (
      <View className="items-start p-4">
        <Button title="Open lightbox" variant="outline" size="sm" onPress={() => store.setState({ open: true })} />
        <Lightbox {...args} open={open} onClose={() => store.setState({ open: false })} />
      </View>
    );
  },
};
