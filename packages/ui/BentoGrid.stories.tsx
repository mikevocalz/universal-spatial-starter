import type { Meta, StoryObj } from '@storybook/react-vite';
import { heroImage, productImage, swatchImage, type ImageAsset } from '@acme/assets/images';
import { BentoGrid, type BentoModule } from './bento/BentoGrid';
import { Photo } from './Photo';
import { Text } from './Text';
import { View } from './tw';

const meta = { title: 'UI/BentoGrid', component: BentoGrid } satisfies Meta<typeof BentoGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

// The photo runs flush to the tile's top edge, so the tile clips it and the photo itself is square.
function Module({ image, alt, title, body }: { image: ImageAsset; alt: string; title: string; body: string }) {
  return (
    <>
      <Photo image={image} alt={alt} rounded={false} className="aspect-[3/2] w-full bg-surface-sunken md:aspect-auto md:min-h-24 md:flex-1" sizes="(min-width: 48rem) 50vw, 100vw" />
      <View className="gap-1 px-5 pt-4">
        <Text className="font-display text-lg font-semibold text-text">{title}</Text>
        <Text tone="muted">{body}</Text>
      </View>
    </>
  );
}

// B1 exactly as docs/design/STORE-CONTRACT.md §5 lists it (bento/rules.test.ts uses the same spans).
const B1: BentoModule[] = [
  { id: 'soft-forms-room', span: { cols: 7, rows: 2 }, dominant: true, compactOrder: 1, action: { label: 'Shop Soft Forms', href: '/collections/soft-forms' },
    content: <Module image={productImage('arc-sofa', 'lifestyle')} alt="Arc sofa in a living room" title="Soft Forms" body="Low, deep seats in bouclé and linen." /> },
  { id: 'material-close-up', span: { cols: 5, rows: 1 }, compactOrder: 2, action: { label: 'See pieces in ivory bouclé', href: '/shop?material=ivory-boucle' },
    content: <Module image={swatchImage('ivory-boucle')} alt="Ivory bouclé up close" title="Ivory bouclé" body="A looped wool that holds its shape." /> },
  { id: 'delivery', span: { cols: 5, rows: 1 }, compactOrder: 4, action: { label: 'Read how delivery works', href: '/delivery' },
    content: <Module image={heroImage('showroom-hero')} alt="The showroom floor" title="Delivery" body="White-glove, to the room of your choice." /> },
  { id: 'walnut-line', span: { cols: 4, rows: 1 }, compactOrder: 3, action: { label: 'See the chair', href: '/products/form-lounge-chair' },
    content: <Module image={productImage('form-lounge-chair', 'packshot')} alt="Form lounge chair" title="Form lounge chair" body="Walnut frame, cognac leather." /> },
  { id: 'dining-room', span: { cols: 8, rows: 1 }, compactOrder: 5, action: { label: 'Shop the Dining Collection', href: '/collections/dining' },
    content: <Module image={productImage('terra-dining-table', 'lifestyle')} alt="Terra dining table set for dinner" title="Dining" body="Tables and chairs for long dinners." /> },
];

/**
 * Populated B1: tiles at the large-surface radius clip their photos. A bento
 * has no loading, empty or error state: a section without valid modules is
 * not rendered (the register throws in development).
 */
export const States: Story = {
  args: { register: 'B1', modules: B1 },
  render: (args) => (
    <View className="p-4">
      <BentoGrid {...args} />
    </View>
  ),
};
