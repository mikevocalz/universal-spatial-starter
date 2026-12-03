import type { Meta, StoryObj } from '@storybook/react-vite';
import { heroImage, productImage, swatchImage } from '@acme/assets/images';
import { Photo } from './Photo';
import { Text } from './Text';
import { View } from './tw';

const meta = { title: 'UI/Photo', component: Photo } satisfies Meta<typeof Photo>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The catalog ratios at the media radius: 4:5 packshot, 3:2 lifestyle, 16:9
 * hero, and a swatch. Photo always shows the blurred preview until the file
 * decodes, so loading is built in; it has no empty or error state.
 */
export const States: Story = {
  args: { image: productImage('arc-sofa', 'packshot'), alt: 'Arc sofa', sizes: '240px' },
  render: () => (
    <View className="gap-6 p-4">
      <View className="flex-row flex-wrap items-start gap-5">
        <View className="w-48 gap-2">
          <Photo image={productImage('arc-sofa', 'packshot')} alt="Arc sofa" className="aspect-[4/5] w-full bg-surface-sunken" sizes="192px" />
          <Text tone="muted">Packshot, 4:5</Text>
        </View>
        <View className="w-72 gap-2">
          <Photo image={productImage('terra-dining-table', 'lifestyle')} alt="Terra dining table set for dinner" className="aspect-[3/2] w-full bg-surface-sunken" sizes="288px" />
          <Text tone="muted">Lifestyle, 3:2</Text>
        </View>
        <View className="w-20 gap-2">
          <Photo image={swatchImage('sage-wool')} alt="" className="aspect-square w-full" sizes="80px" />
          <Text tone="muted">Swatch</Text>
        </View>
      </View>
      <View className="max-w-3xl gap-2">
        <Photo image={heroImage('showroom-hero')} alt="The showroom floor" className="aspect-video w-full bg-surface-sunken" sizes="768px" priority />
        <Text tone="muted">Hero, 16:9, loaded eagerly</Text>
      </View>
    </View>
  ),
};
