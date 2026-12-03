import type { Meta, StoryObj } from '@storybook/react-vite';
import { Menu } from './Menu';
import { Text } from './Text';
import { View } from './tw';
import { check } from './story-assert';

const ACTIONS = [
  { id: 'share', title: 'Share' },
  { id: 'duplicate', title: 'Duplicate' },
  { id: 'archive', title: 'Archive', disabled: true },
  { id: 'delete', title: 'Delete', destructive: true },
] as const;

const meta = {
  title: 'UI/Menu',
  component: Menu,
  args: {
    actions: ACTIONS,
    onAction: () => {},
    children: <Text className="text-lg text-text">⋯</Text>,
  },
} satisfies Meta<typeof Menu>;
export default meta;
type Story = StoryObj<typeof meta>;

// The panel opens over the canvas, so leave room below the trigger for it.
/** Click the trigger to open. Native renders the OS menu. */
export const Default: Story = {
  render: (args) => (
    <View className="h-72 items-end p-4">
      <Menu {...args} />
    </View>
  ),
};

export const WithTitle: Story = {
  ...Default,
  args: { title: 'Setlist' },
};

/** Opens the panel: plain, disabled (muted, not pressable) and destructive (`danger`) rows. Hover sinks a row. */
export const Open: Story = {
  ...Default,
  args: { title: 'Setlist' },
  play: ({ canvasElement }) => {
    const details = canvasElement.querySelector('details');
    check(details, 'no disclosure rendered');
    details.open = true;
    check(canvasElement.querySelectorAll('[role="menuitem"]').length === ACTIONS.length, 'not every action rendered a menuitem');
    const archive = [...canvasElement.querySelectorAll('[role="menuitem"]')].find((el) => el.textContent === 'Archive');
    check(archive?.getAttribute('aria-disabled') === 'true', 'the disabled action is not aria-disabled');
  },
};

/** Keyboard focus on a row: the same sunken tint as hover. */
export const Focus: Story = {
  ...Default,
  play: ({ canvasElement }) => {
    const details = canvasElement.querySelector('details');
    check(details, 'no disclosure rendered');
    details.open = true;
    const first = canvasElement.querySelector<HTMLElement>('[role="menuitem"]');
    check(first, 'no menuitem rendered');
    first.focus();
    check(document.activeElement === first, 'the first menu item did not take focus');
  },
};
