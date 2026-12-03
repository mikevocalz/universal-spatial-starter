import type { Meta, StoryObj } from '@storybook/react-vite';
import { Checkbox } from './Checkbox';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './tw';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { check, until } from './story-assert';

const meta = {
  title: 'UI/Checkbox',
  component: Checkbox,
  args: { checked: false, onChange: () => {}, label: 'Accept terms' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'neon'] },
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
} satisfies Meta<typeof Checkbox>;
export default meta;
type Story = StoryObj<typeof meta>;

function LiveCheckbox({ label }: { label: string }) {
  const store = useInstanceStore(() => ({ checked: false }));
  const checked = useStore(store, (s) => s.checked);
  return <Checkbox checked={checked} onChange={(next) => store.setState({ checked: next })} label={label} />;
}

/** The kit box. Click, or Tab to it and press Enter, to toggle. */
export const Default: Story = { render: () => <View className="p-4"><LiveCheckbox label="Email me when it ships" /></View> };

/** Unchecked, checked, mixed, disabled, error and box-only, side by side. */
export const States: Story = {
  render: () => (
    <View className="gap-3 p-4">
      <Checkbox checked={false} onChange={() => {}} label="Unchecked" />
      <Checkbox checked onChange={() => {}} label="Checked" />
      <Checkbox checked={false} indeterminate onChange={() => {}} label="Some rooms shared" />
      <Checkbox checked={false} onChange={() => {}} label="Disabled" disabled />
      <Checkbox checked onChange={() => {}} label="Checked disabled" disabled />
      <Checkbox checked={false} onChange={() => {}} label="Accept the sharing terms" error="Tick this to share the room." />
      <Checkbox checked onChange={() => {}} label="Box only" hideLabel />
    </View>
  ),
  /** Browser check: a mixed box reports `aria-checked="mixed"`; a box-only one keeps its name and drops the text. */
  play: async ({ canvas }) => {
    const mixed = canvas.getByRole('checkbox', { name: 'Some rooms shared' });
    check(mixed.getAttribute('aria-checked') === 'mixed', `indeterminate box is aria-checked=${mixed.getAttribute('aria-checked')}`);
    const boxOnly = canvas.getByRole('checkbox', { name: 'Box only' });
    check(boxOnly.getAttribute('aria-checked') === 'true', 'the box-only checkbox lost its checked state');
    check(canvas.queryByText('Box only') === null, 'hideLabel still draws the label text');
    check(canvas.getByText('Unchecked') !== null, 'a labelled checkbox stopped drawing its text');
    const errored = canvas.getByRole('checkbox', { name: 'Accept the sharing terms' });
    check(errored.getAttribute('aria-invalid') === 'true', 'the errored box is not aria-invalid');
    check(canvas.getByRole('checkbox', { name: 'Disabled' }).getAttribute('aria-disabled') === 'true', 'the disabled box is not aria-disabled');
  },
};

/** Keyboard focus: Tab lands on the row and draws the `focus` ring; Enter toggles it. */
export const Focus: Story = {
  render: () => <View className="p-4"><LiveCheckbox label="Email me when it ships" /></View>,
  play: async ({ canvas, userEvent }) => {
    const box = canvas.getByRole('checkbox', { name: 'Email me when it ships' });
    await userEvent.tab();
    check(document.activeElement === box, 'Tab did not reach the checkbox');
    await userEvent.keyboard('{Enter}');
    await until(() => box.getAttribute('aria-checked') === 'true', 'Enter did not check the box');
  },
};

function PresetDemo() {
  const store = useInstanceStore(() => ({ cobalt: true, amber: false, clay: true, azure: false }));
  const values = useStore(store);
  return (
    <View className="gap-2 p-4">
      {PRESETS.map((d) => (
        <Checkbox
          key={d}
          variant="neon"
          preset={d}
          checked={values[d]}
          onChange={(next) => store.setState({ [d]: next })}
          label={`Follow ${PRESET_NAME[d]}`}
        />
      ))}
      <Checkbox variant="neon" checked={false} indeterminate onChange={() => {}} label="Some rooms shared" />
      <Checkbox variant="neon" checked onChange={() => {}} label="Locked" disabled />
    </View>
  );
}

/** Labs only: `variant="neon"` draws the night tile that fills with each preset's tone. Click to toggle. */
export const LabsNeon: Story = { name: 'Labs (neon)', render: () => <PresetDemo /> };
