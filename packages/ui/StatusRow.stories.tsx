import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusRow } from './StatusRow';
import { View } from './tw';
import { check } from './story-assert';

const meta = { title: 'UI/StatusRow', component: StatusRow } satisfies Meta<typeof StatusRow>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A single pending-consent chip, mapped to the neutral status tone. */
export const Pending: Story = {
  args: {
    items: [{ id: 'pending', label: 'Waiting for a grown-up', tone: 'pending' }],
  },
  render: (args) => (
    <View className="p-4">
      <StatusRow {...args} />
    </View>
  ),
};

/** An offline chip, mapped onto the danger tone so it reads as an error state. */
export const Offline: Story = {
  args: {
    items: [{ id: 'offline', label: 'Offline', tone: 'offline' }],
  },
  render: (args) => (
    <View className="p-4">
      <StatusRow {...args} />
    </View>
  ),
};

/** Both onboarding statuses in one row. */
export const Both: Story = {
  args: {
    items: [
      { id: 'pending', label: 'Waiting for a grown-up', tone: 'pending' },
      { id: 'offline', label: 'Offline', tone: 'offline' },
    ],
  },
  render: (args) => (
    <View className="p-4">
      <StatusRow {...args} />
    </View>
  ),
};

/** An item with an action: a muted line plus a text link. */
export const WithAction: Story = {
  args: {
    items: [
      { id: 'pending', label: 'Waiting for a grown-up', tone: 'pending' },
      { id: 'notifications', label: 'Notifications are off', action: { label: 'Turn on', onPress: () => {} } },
    ],
  },
  render: (args) => (
    <View className="p-4">
      <StatusRow {...args} />
    </View>
  ),
};

/** Keyboard focus on the action link: the kit `focus` ring on the control radius. */
export const Focus: Story = {
  ...WithAction,
  play: ({ canvasElement }) => {
    const link = canvasElement.querySelector<HTMLElement>('[role="link"], a');
    check(link, 'no action link rendered');
    link.focus();
    check(document.activeElement === link, 'the action link did not take focus');
  },
};

/** States: one status, two statuses, and empty (renders nothing). */
export const States: Story = {
  args: { items: [] },
  render: () => (
    <View className="gap-4 p-4">
      <StatusRow items={[{ id: 'pending', label: 'Waiting for a grown-up', tone: 'pending' }]} />
      <StatusRow items={[{ id: 'pending', label: 'Waiting for a grown-up', tone: 'pending' }, { id: 'offline', label: 'Offline', tone: 'offline' }]} />
      <StatusRow items={[]} />
    </View>
  ),
};
