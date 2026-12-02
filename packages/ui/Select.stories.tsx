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
    variant: { control: 'inline-radio', options: ['default', 'neon'] },
    skin: { control: 'inline-radio', options: ['kit', 'semantic'] },
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
} satisfies Meta<typeof Select>;
export default meta;
type Story = StoryObj<typeof meta>;

const ROLE_OPTIONS = [
  { value: 'viewer', label: 'Viewer' },
  { value: 'editor', label: 'Editor' },
  { value: 'admin', label: 'Admin' },
  { value: 'owner', label: 'Owner', disabled: true },
];

/** The kit field: raised face, `border-strong` edge, control radius. Open it to see the picker. */
export const Default: Story = {
  args: { label: 'Role', value: 'editor', options: ROLE_OPTIONS, hint: 'Owners are set by the studio.' },
  render: (args) => (
    <View className="max-w-content-form p-4">
      <Select {...args} />
    </View>
  ),
};

/** Rest, hint, error, disabled and unset side by side, in both skins. */
export const States: Story = {
  render: () => (
    <View className="max-w-content-form gap-4 p-4">
      <Select label="Role" value="editor">
        <Option value="viewer">Viewer</Option>
        <Option value="editor">Editor</Option>
        <Option value="admin">Admin</Option>
        <Option value="owner">Owner</Option>
      </Select>
      <Select label="Room" value="study" hint="Used to suggest pieces." options={[{ value: 'study', label: 'Study' }, { value: 'kitchen', label: 'Kitchen' }]} />
      <Select label="Team" error="Choose a team." value="">
        <Option value="">—</Option>
        <Option value="design">Design</Option>
      </Select>
      <Select label="Locked" disabled value="editor">
        <Option value="editor">Editor</Option>
      </Select>
      <Select label="Unset" options={[{ value: 'customer', label: 'Customer request' }]} />
      <Select skin="semantic" label="Sort (semantic skin)" value="new" options={[{ value: 'new', label: 'Newest' }, { value: 'price', label: 'Price' }]} />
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
    const room = canvas.getByLabelText('Room');
    const hint = document.getElementById(room.getAttribute('aria-describedby') ?? '');
    check(hint?.textContent === 'Used to suggest pieces.', 'the hint is not linked with aria-describedby');
    check((canvas.getByLabelText('Locked') as HTMLSelectElement).disabled, 'Locked is not disabled');
    const unset = canvas.getByLabelText('Unset') as HTMLSelectElement;
    check(unset.value === '' && unset.selectedOptions[0]?.textContent === '', 'an unset value shows an option');
    await userEvent.selectOptions(unset, 'customer');
    const unsetPicked: string = unset.value;
    check(unsetPicked === 'customer', 'picking the first option of an unset field did not register');
  },
};

/** Keyboard focus: Tab lands on the select and the field edge takes the `focus` colour. */
export const Focus: Story = {
  render: () => (
    <View className="max-w-content-form p-4">
      <Select label="Role" value="viewer" options={ROLE_OPTIONS} />
    </View>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    check(document.activeElement === canvas.getByLabelText('Role'), 'Tab did not reach the select');
  },
};

const PRESET_OPTIONS = [
  { value: 'cobalt', label: 'Cobalt' },
  { value: 'amber', label: 'Amber' },
  { value: 'clay', label: 'Clay' },
  { value: 'azure', label: 'Azure' },
];

/** Labs only: `variant="neon"` draws the night well with a tone nameplate; `tone`, `preset` and `rounded` apply here. */
export const LabsNeon: Story = {
  name: 'Labs (neon)',
  render: () => (
    <View className="max-w-content-form gap-5 p-4">
      <Select variant="neon" preset="cobalt" label="Home preset" value="cobalt" options={PRESET_OPTIONS} />
      <Select variant="neon" preset="amber" label="Rival preset" value="clay" options={PRESET_OPTIONS} />
      <Select variant="neon" preset="clay" label="Missing" value="" error="Choose a preset." options={[{ value: '', label: 'Choose one' }, ...PRESET_OPTIONS]} />
      <Select variant="neon" preset="azure" label="Locked" disabled value="azure" options={PRESET_OPTIONS} />
      <Select variant="neon" rounded={false} tone="leaf" label="Square well" value="amber" options={PRESET_OPTIONS} />
    </View>
  ),
};
