import type { Meta, StoryObj } from '@storybook/react-vite';
import { productImage } from '@acme/assets/images';
import { EditorialCard } from './EditorialCard';
import { Photo } from './Photo';
import { Text } from './Text';
import { View } from './tw';

const meta = { title: 'UI/EditorialCard', component: EditorialCard } satisfies Meta<typeof EditorialCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Populated, on the page face: the photo runs flush on the left and the card
 * clips it at the media radius, so the photo itself is square. The second card
 * is the labs night face. EditorialCard has no loading,
 * empty or error state; its caller renders the story or nothing.
 */
export const States: Story = {
  args: { media: null, children: null },
  render: () => (
    <View className="max-w-2xl gap-6 p-4">
      <EditorialCard media={<Photo image={productImage('drift-daybed', 'lifestyle')} alt="Drift daybed by a window" rounded={false} className="absolute inset-0" sizes="400px" />}>
        <Text className="font-display text-lg text-text">Drift daybed</Text>
        <Text className="text-sm text-text-secondary">Oak frame, linen cushion, made to order in eight weeks.</Text>
      </EditorialCard>
      <EditorialCard surface="night" rounded={false} media={<Photo image={productImage('halo-floor-lamp', 'lifestyle')} alt="Halo floor lamp in a reading corner" rounded={false} className="absolute inset-0" sizes="400px" />}>
        <Text className="font-display text-lg text-ink-50">Labs only</Text>
        <Text className="text-sm text-silver-300">{'surface="night" rounded={false}: the square night card.'}</Text>
      </EditorialCard>
    </View>
  ),
};
