import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tooltip } from './Tooltip';
import { View } from './html/elements.web';
import { Button } from './html/host.web';

const meta = { title: 'UI/Tooltip', component: Tooltip } satisfies Meta<typeof Tooltip>;
export default meta;
type Story = StoryObj<typeof meta>;
export const ContextualHelp: Story = {
  args: { label: 'Save changes without publishing.', children: <Button className="acme-action" onPress={() => {}}>Save draft</Button> },
  decorators: [(Story) => <View className="acme-admin acme-panel"><Story /></View>],
};
