import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusDot } from './StatusDot';
import { Text } from './Text';
import { View } from './tw';

const meta = { title: 'UI/StatusDot', component: StatusDot } satisfies Meta<typeof StatusDot>;
export default meta;
type Story = StoryObj<typeof meta>;

const ROWS = [
  { tone: 'ink', label: 'Unread' },
  { tone: 'neutral', label: 'Draft' },
  { tone: 'accent', label: 'Selected' },
  { tone: 'info', label: 'In transit' },
  { tone: 'success', label: 'Delivered' },
  { tone: 'danger', label: 'Payment failed' },
] as const;

/**
 * Every tone beside the word it marks, each size, and a lone dot named by
 * `label`. A dot is a state marker: it has no loading, empty or error state.
 */
export const States: Story = {
  render: () => (
    <View className="gap-6 p-4">
      <View className="gap-3">
        {ROWS.map((row) => (
          <View key={row.tone} className="flex-row items-center gap-2">
            <StatusDot tone={row.tone} />
            <Text>{row.label}</Text>
          </View>
        ))}
      </View>
      <View className="flex-row items-center gap-3">
        <StatusDot tone="success" size="sm" />
        <StatusDot tone="success" size="md" />
        <StatusDot tone="success" size="lg" />
        <Text tone="muted">sm, md, lg</Text>
      </View>
      <View className="flex-row items-center gap-3">
        <StatusDot tone="danger" label="Payment failed" />
        <Text tone="muted">Alone, with a spoken label</Text>
      </View>
    </View>
  ),
};
