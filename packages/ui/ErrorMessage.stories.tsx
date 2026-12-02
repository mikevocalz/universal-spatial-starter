import type { Meta, StoryObj } from '@storybook/react-vite';
import { create } from 'zustand';
import { ErrorMessage } from './ErrorMessage';
import { Button } from './Button';
import { Text } from './Text';
import { View } from './tw';

const meta = {
  title: 'UI/ErrorMessage',
  component: ErrorMessage,
  args: { message: 'Couldn’t save the address. Check the postcode and try again.' },
} satisfies Meta<typeof ErrorMessage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Visible: Story = {};

// Story state — zustand always (repo rule).
const useErrorDemo = create<{ show: boolean; toggle: () => void }>((set) => ({
  show: true,
  toggle: () => set((s) => ({ show: !s.show })),
}));

export const CollapsesWhenEmpty: Story = {
  render: function Render() {
    const { show, toggle } = useErrorDemo();
    return (
      <View className="max-w-content-form gap-3 p-4">
        <View className="gap-2">
          <Text variant="heading">Form footer</Text>
          <ErrorMessage message={show ? 'Couldn’t save the address. Check the postcode and try again.' : undefined} />
          <Text variant="caption" tone="muted">
            With no message the alert renders nothing and the row above collapses.
          </Text>
        </View>
        <Button
          title={show ? 'Clear error' : 'Raise error'}
          variant="outline"
          size="sm"
          onPress={toggle}
        />
      </View>
    );
  },
};

/** States: error (a short and a wrapping message) and empty (renders nothing). */
export const States: Story = {
  render: () => (
    <View className="max-w-content-form gap-3 p-4">
      <ErrorMessage message="Enter a postcode." />
      <ErrorMessage message="Couldn’t reach the payment provider. Your card was not charged; try again in a minute." />
      <ErrorMessage message={undefined} />
    </View>
  ),
};
