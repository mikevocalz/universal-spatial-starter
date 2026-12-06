import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarMonthGrid } from './CalendarMonthGrid';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './tw';
import { check } from './story-assert';

const meta = {
  title: 'UI/CalendarMonthGrid',
  component: CalendarMonthGrid,
  args: { value: '2026-12-01', today: '2026-12-01', onChange: () => {} },
  decorators: [(Story) => <View className="max-w-content-form bg-bg p-4"><Story /></View>],
} satisfies Meta<typeof CalendarMonthGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

export const BookingDate: Story = {
  render: function Render(args) {
    const store = useInstanceStore(() => ({ value: args.value }));
    const value = useStore(store, state => state.value);
    return <CalendarMonthGrid {...args} value={value} onChange={next => store.setState({ value: next })} />;
  },
  args: { minimumDate: '2026-12-01', maximumDate: '2027-03-31', label: 'Appointment date' },
};

/** Selected day (accent fill) and today (a `border-strong` ring) on different days. Hover sinks a day. */
export const SelectedAndToday: Story = {
  args: { value: '2026-12-09', today: '2026-12-02', label: 'Appointment date' },
};

/** Days outside the bounds are unavailable: faded and not pressable. */
export const Bounded: Story = {
  args: { value: '2026-12-10', minimumDate: '2026-12-07', maximumDate: '2026-12-18', label: 'Appointment date' },
};

/** The whole grid disabled. */
export const Disabled: Story = {
  args: { value: '2026-12-09', disabled: true, label: 'Appointment date' },
};

/** Keyboard focus on the selected day: the kit `focus` ring around the accent fill. */
export const Focus: Story = {
  args: { value: '2026-12-09', today: '2026-12-02', label: 'Appointment date' },
  play: ({ canvasElement }) => {
    const table = canvasElement.querySelector('[role="table"][aria-label]');
    check(table && table.getAttribute('aria-label')?.includes('2026'), 'the calendar must announce the displayed month');
    const day = table.querySelector<HTMLElement>('[aria-pressed="true"]');
    check(day, 'no selected day rendered');
    day.focus();
    check(document.activeElement === day, 'the selected day did not take focus');
  },
};
