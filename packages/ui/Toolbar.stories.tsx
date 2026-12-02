import type { Meta, StoryObj } from '@storybook/react-vite';
import { Toolbar } from './Toolbar';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { ChevronLeft } from './icons';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { View } from './tw';

const meta = {
  title: 'UI/Toolbar',
  component: Toolbar,
  args: { title: 'Repertoire' },
  argTypes: {
    preset: { control: 'inline-radio', options: PRESETS },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
} satisfies Meta<typeof Toolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithLeadingAndActions: Story = {
  render: (args) => (
    <Toolbar
      {...args}
      leading={<IconButton icon={<ChevronLeft size={20} className="text-text" />} variant="ghost" aria-label="Back" onPress={() => {}} />}
      actions={
        <>
          <Button title="Filter" variant="ghost" size="sm" onPress={() => {}} />
          <Button title="Add" size="sm" onPress={() => {}} />
        </>
      }
    />
  ),
};

export const ActionsOnly: Story = {
  args: {
    title: undefined,
    actions: <Button title="Done" variant="ghost" size="sm" onPress={() => {}} />,
  },
};

/** Labs only: `preset` opts into the night bar with a tone cornice, one per preset. ATELIER routes leave it out. */
export const Presets: Story = {
  render: () => (
    <View className="gap-4">
      {PRESETS.map((d) => (
        <Toolbar
          key={d}
          title={PRESET_NAME[d]}
          preset={d}
          actions={<Button title="Add" size="sm" onPress={() => {}} />}
        />
      ))}
    </View>
  ),
};

/** States: title only, title with leading and actions, actions only. A toolbar has no empty, loading or error state. */
export const States: Story = {
  render: () => (
    <View className="gap-4">
      <Toolbar title="Repertoire" />
      <Toolbar
        title="Repertoire"
        leading={<IconButton icon={<ChevronLeft size={20} className="text-text" />} variant="ghost" aria-label="Back" onPress={() => {}} />}
        actions={<Button title="Add" size="sm" onPress={() => {}} />}
      />
      <Toolbar actions={<Button title="Done" variant="ghost" size="sm" onPress={() => {}} />} />
    </View>
  ),
};
