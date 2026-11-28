import type { Meta, StoryObj } from '@storybook/react-vite';
import { Switch } from './Switch';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './tw';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';

const meta = {
  title: 'UI/Switch',
  component: Switch,
  args: { value: false, onChange: () => {}, label: 'Rehearsal reminders' },
  argTypes: {
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
} satisfies Meta<typeof Switch>;
export default meta;
type Story = StoryObj<typeof meta>;

/** No variant: the neon toggle, off, on and disabled. */
export const States: Story = {
  render: () => (
    <View className="max-w-content-form gap-4 p-4">
      <Switch value={false} onChange={() => {}} label="Off" />
      <Switch value onChange={() => {}} label="On" />
      <Switch value={false} onChange={() => {}} label="Disabled" disabled />
      <Switch value onChange={() => {}} label="On, disabled" disabled />
    </View>
  ),
};

function PresetDemo() {
  const store = useInstanceStore(() => ({ cobalt: true, amber: false, clay: true, azure: false }));
  const values = useStore(store);
  return (
    <View className="max-w-content-form gap-4 p-4">
      {PRESETS.map((d) => (
        <Switch
          key={d}
          preset={d}
          value={values[d]}
          onChange={(next) => store.setState({ [d]: next })}
          label={`${PRESET_NAME[d]} alerts`}
        />
      ))}
    </View>
  );
}

/** Preset showcase: the track fills with each preset's tone; the thumb slides (instant under reduced motion). */
export const Neon: Story = { render: () => <PresetDemo /> };
