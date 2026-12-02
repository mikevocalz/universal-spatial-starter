import type { Meta, StoryObj } from '@storybook/react-vite';
import { motifImage } from '@acme/assets/motif';
import { Divider } from './layout/Divider';
import { Heading } from './Heading';
import { Text } from './Text';
import { View } from './tw';

const meta = { title: 'Layout/Divider', component: Divider } satisfies Meta<typeof Divider>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Between two sections: the plain hairline, then the band carrying the
 * Plainsawn `divider` motif, swapped by scheme. A divider has no loading,
 * empty or error state.
 */
export const States: Story = {
  render: () => (
    <View className="max-w-4xl p-4">
      <Heading level={2}>Soft Forms</Heading>
      <Text tone="muted">Low, deep seats in bouclé and linen.</Text>
      <Divider />
      <Heading level={2}>Dining</Heading>
      <Text tone="muted">Tables and chairs for long dinners.</Text>
      <Divider art={motifImage('divider')} spacing="lg" />
      <Heading level={2}>Halo floor lamp</Heading>
      <Text tone="muted">Brushed brass.</Text>
    </View>
  ),
};
