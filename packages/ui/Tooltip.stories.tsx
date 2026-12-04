import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tooltip } from './Tooltip';
import { View } from './html/elements.web';
import { Button } from './html/host.web';
import { check } from './story-assert';

const meta = { title: 'UI/Tooltip', component: Tooltip } satisfies Meta<typeof Tooltip>;
export default meta;
type Story = StoryObj<typeof meta>;
export const ContextualHelp: Story = {
  args: { label: 'Save changes without publishing.', children: <Button className="acme-action" onPress={() => {}}>Save draft</Button> },
  decorators: [(Story) => <View className="acme-admin acme-panel"><Story /></View>],
};

/** Shown: keyboard focus on the trigger opens the bubble. Hidden is the ContextualHelp story at rest. */
export const Shown: Story = {
  ...ContextualHelp,
  play: async ({ canvasElement }) => {
    const trigger = canvasElement.querySelector('button');
    check(trigger, 'no trigger');
    trigger.focus();
  },
};
