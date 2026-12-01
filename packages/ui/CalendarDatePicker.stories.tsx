import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDatePicker } from './CalendarDatePicker';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './tw';

const meta = {
  title: 'UI/CalendarDatePicker',
  component: CalendarDatePicker,
  args: { value: '2026-12-01', today: '2026-12-01', onChange: () => {} },
  decorators: [(Story) => <View className="max-w-content-form bg-bg p-4"><Story /></View>],
} satisfies Meta<typeof CalendarDatePicker>;
export default meta;
type Story = StoryObj<typeof meta>;

export const BookingDate: Story = {
  render: function Render(args) {
    const store = useInstanceStore(() => ({ value: args.value }));
    const value = useStore(store, state => state.value);
    return <CalendarDatePicker {...args} value={value} onChange={next => store.setState({ value: next })} />;
  },
  args: { minimumDate: '2026-12-01', maximumDate: '2027-03-31', label: 'Appointment date' },
};
