import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDatePicker, CalendarTimePicker } from './CalendarDatePicker';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './html/elements.web';
import { check } from './story-assert';

const meta = { title: 'UI/Appointment date and time' } satisfies Meta;
export default meta;

export const ChangeAppointment: StoryObj<typeof meta> = {
  render: function Render() {
    const store = useInstanceStore(() => ({ day: '2026-12-08', time: '10:30' }));
    const { day, time } = useStore(store);
    return (
      <View>
        <CalendarDatePicker value={day} minimumDate="2026-12-07" maximumDate="2026-12-18"
          label="Appointment date" onChange={value => store.setState({ day: value })} />
        <CalendarTimePicker value={time} label="Start time" onChange={value => store.setState({ time: value })} />
      </View>
    );
  },
  play: ({ canvasElement }) => {
    const date = canvasElement.querySelector<HTMLInputElement>('input[type="date"]');
    const time = canvasElement.querySelector<HTMLInputElement>('input[type="time"]');
    check(date?.labels?.[0]?.textContent === 'Appointment date', 'date field needs its visible label');
    check(time?.labels?.[0]?.textContent === 'Start time', 'time field needs its visible label');
    date.value = '2026-12-06';
    check(date.validity.rangeUnderflow, 'browser must enforce the first bookable day');
    date.value = '2026-12-08';
    check(date.validity.valid, 'selected day must be bookable');
  },
};
