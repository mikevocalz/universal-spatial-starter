import type { Meta, StoryObj } from '@storybook/react-vite';
import { Checkbox } from './Checkbox';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './tw';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';

const meta = {
  title: 'UI/Checkbox',
  component: Checkbox,
  args: { checked: false, onChange: () => {}, label: 'Accept terms' },
  argTypes: {
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
} satisfies Meta<typeof Checkbox>;
export default meta;
type Story = StoryObj<typeof meta>;

/** No variant: the neon tile. Unchecked, checked, disabled, and an error. */
export const States: Story = {
  render: () => (
    <View className="gap-3 p-4">
      <Checkbox checked={false} onChange={() => {}} label="Unchecked" />
      <Checkbox checked onChange={() => {}} label="Checked" />
      <Checkbox checked={false} onChange={() => {}} label="Disabled" disabled />
      <Checkbox checked onChange={() => {}} label="Checked disabled" disabled />
      <Checkbox checked={false} onChange={() => {}} label="Accept the sharing terms" error="Tick this to share the room." />
    </View>
  ),
};

function PresetDemo() {
  const store = useInstanceStore(() => ({ cobalt: true, amber: false, clay: true, azure: false }));
  const values = useStore(store);
  return (
    <View className="gap-2 p-4">
      {PRESETS.map((d) => (
        <Checkbox
          key={d}
          preset={d}
          checked={values[d]}
          onChange={(next) => store.setState({ [d]: next })}
          label={`Follow ${PRESET_NAME[d]}`}
        />
      ))}
    </View>
  );
}

/** Preset showcase: the tile fills with each preset's tone. Click to toggle. */
export const Neon: Story = { render: () => <PresetDemo /> };
