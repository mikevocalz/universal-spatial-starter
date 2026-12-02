import type { Meta, StoryObj } from '@storybook/react-vite';
import { Switch } from './Switch';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './tw';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { check, until } from './story-assert';

const meta = {
  title: 'UI/Switch',
  component: Switch,
  args: { value: false, onChange: () => {}, label: 'Rehearsal reminders' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'neon'] },
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
} satisfies Meta<typeof Switch>;
export default meta;
type Story = StoryObj<typeof meta>;

function LiveSwitch({ label }: { label: string }) {
  const store = useInstanceStore(() => ({ value: false }));
  const value = useStore(store, (s) => s.value);
  return <Switch value={value} onChange={(next) => store.setState({ value: next })} label={label} />;
}

/** The kit switch: the round track fills with `accent` when on. Click the row to toggle. */
export const Default: Story = { render: () => <View className="max-w-content-form p-4"><LiveSwitch label="Delivery alerts" /></View> };

/** Off, on and both disabled, side by side. */
export const States: Story = {
  render: () => (
    <View className="max-w-content-form gap-4 p-4">
      <Switch value={false} onChange={() => {}} label="Off" />
      <Switch value onChange={() => {}} label="On" />
      <Switch value={false} onChange={() => {}} label="Disabled" disabled />
      <Switch value onChange={() => {}} label="On, disabled" disabled />
    </View>
  ),
  /** Browser check: each row is a named switch carrying its state. */
  play: async ({ canvas }) => {
    check(canvas.getByRole('switch', { name: 'On' }).getAttribute('aria-checked') === 'true', 'the on switch is not aria-checked');
    check(canvas.getByRole('switch', { name: 'Off' }).getAttribute('aria-checked') === 'false', 'the off switch is not aria-checked=false');
    check(canvas.getByRole('switch', { name: 'Disabled' }).getAttribute('aria-disabled') === 'true', 'the disabled switch is not aria-disabled');
  },
};

/** Keyboard focus: Tab lands on the row and draws the `focus` ring; Enter toggles it. */
export const Focus: Story = {
  render: () => <View className="max-w-content-form p-4"><LiveSwitch label="Delivery alerts" /></View>,
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole('switch', { name: 'Delivery alerts' });
    await userEvent.tab();
    check(document.activeElement === toggle, 'Tab did not reach the switch');
    await userEvent.keyboard('{Enter}');
    await until(() => toggle.getAttribute('aria-checked') === 'true', 'Enter did not turn the switch on');
  },
};

function PresetDemo() {
  const store = useInstanceStore(() => ({ cobalt: true, amber: false, clay: true, azure: false }));
  const values = useStore(store);
  return (
    <View className="max-w-content-form gap-4 p-4">
      {PRESETS.map((d) => (
        <Switch
          key={d}
          variant="neon"
          preset={d}
          value={values[d]}
          onChange={(next) => store.setState({ [d]: next })}
          label={`${PRESET_NAME[d]} alerts`}
        />
      ))}
      <Switch variant="neon" rounded={false} value onChange={() => {}} label="Square track" />
      <Switch variant="neon" value onChange={() => {}} label="Locked" disabled />
    </View>
  );
}

/** Labs only: `variant="neon"` draws the track that fills with each preset's tone. */
export const LabsNeon: Story = { name: 'Labs (neon)', render: () => <PresetDemo /> };
