import { Option } from './html';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Select } from './Select';
import { View } from './tw';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS } from './preset/presets';
import { check } from './story-assert';

const meta = {
  title: 'UI/Select',
  component: Select,
  args: { label: 'Role' },
  argTypes: {
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
} satisfies Meta<typeof Select>;
export default meta;
type Story = StoryObj<typeof meta>;

export const States: Story = {
  render: () => (
    <View className="max-w-content-form gap-4 p-4">
      <Select label="Role" value="editor">
        <Option value="viewer">Viewer</Option>
        <Option value="editor">Editor</Option>
        <Option value="admin">Admin</Option>
        <Option value="owner">Owner</Option>
      </Select>
      <Select label="Team" error="Choose a team." value="">
        <Option value="">—</Option>
        <Option value="design">Design</Option>
      </Select>
      <Select label="Locked" disabled value="editor">
        <Option value="editor">Editor</Option>
      </Select>
      <Select label="Unset" options={[{ value: 'customer', label: 'Customer request' }]} />
    </View>
  ),
  /** Browser check: each field is a real `<select>` named by its label, and an error is wired to it. */
  play: async ({ canvas, userEvent }) => {
    const role = canvas.getByLabelText('Role');
    check(role instanceof HTMLSelectElement, `Role is <${role.tagName.toLowerCase()}>, not <select>`);
    check(role.value === 'editor', `starting value is ${role.value}`);
    await userEvent.selectOptions(role, 'admin');
    const picked: string = role.value;
    check(picked === 'admin', 'picking Admin did not change the value');
    const team = canvas.getByLabelText('Team');
    check(team.getAttribute('aria-invalid') === 'true', 'the errored field is not aria-invalid');
    const message = document.getElementById(team.getAttribute('aria-describedby') ?? '');
    check(message?.textContent === 'Choose a team.', 'the error is not linked with aria-describedby');
    check((canvas.getByLabelText('Locked') as HTMLSelectElement).disabled, 'Locked is not disabled');
    const unset = canvas.getByLabelText('Unset') as HTMLSelectElement;
    check(unset.value === '' && unset.selectedOptions[0]?.textContent === '', 'an unset value shows an option');
    await userEvent.selectOptions(unset, 'customer');
    const unsetPicked: string = unset.value;
    check(unsetPicked === 'customer', 'picking the first option of an unset field did not register');
  },
};

const PRESET_OPTIONS = [
  { value: 'cobalt', label: 'Cobalt' },
  { value: 'amber', label: 'Amber' },
  { value: 'clay', label: 'Clay' },
  { value: 'azure', label: 'Azure' },
];

/** Preset showcase, options passed as data (NeonBlade's API). */
export const Neon: Story = {
  render: () => (
    <View className="max-w-content-form gap-5 p-4">
      <Select preset="cobalt" label="Home preset" value="cobalt" options={PRESET_OPTIONS} />
      <Select preset="amber" label="Rival preset" value="clay" options={PRESET_OPTIONS} />
      <Select preset="clay" label="Missing" value="" error="Choose a preset." options={[{ value: '', label: 'Choose one' }, ...PRESET_OPTIONS]} />
      <Select preset="azure" label="Locked" disabled value="azure" options={PRESET_OPTIONS} />
    </View>
  ),
};

/** Rounding is opt-in: `rounded` softens the well and the open list together. */
export const Rounded: Story = {
  render: () => (
    <View className="max-w-content-form gap-4 p-4">
      <Select rounded preset="azure" label="Rounded" value="amber" options={PRESET_OPTIONS} />
    </View>
  ),
};
