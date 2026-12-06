import type { Meta, StoryObj } from '@storybook/react-vite';
import { VirtualList } from './VirtualList';
import { Avatar } from './Avatar';
import { Text } from './Text';
import { View } from './tw';

const PEOPLE = Array.from({ length: 5000 }, (_, i) => ({
  id: String(i),
  name: `Person ${i + 1}`,
  role: ['Viewer', 'Editor', 'Admin'][i % 3] as string,
}));

const meta = {
  parameters: { a11y: { test: 'error' } },
  title: 'UI/VirtualList',
  component: VirtualList,
  args: { data: PEOPLE, renderItem: () => null },
} satisfies Meta<typeof VirtualList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FiveThousandRows: Story = {
  render: () => (
    <View className="max-w-content-form p-4">
      <VirtualList
        data={PEOPLE}
        keyExtractor={(p) => p.id}
        estimatedItemSize={64}
        className="h-96 overflow-hidden rounded-media border border-border/60 bg-surface-raised shadow-card"
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3 border-b border-border px-4 py-3">
            <Avatar name={item.name} size="sm" />
            <View className="flex-1">
              <Text className="font-medium">{item.name}</Text>
              <Text variant="caption" tone="muted">{item.role}</Text>
            </View>
          </View>
        )}
      />
    </View>
  ),
};

/** States: populated only. The list has no empty, loading or error state of its own; the screen around it shows EmptyState, LoadingSkeleton or a Banner instead. */
export const States: Story = {
  render: () => (
    <View className="max-w-content-form p-4">
      <VirtualList
        data={PEOPLE.slice(0, 3)}
        keyExtractor={(p) => p.id}
        estimatedItemSize={64}
        className="h-56 overflow-hidden rounded-media border border-border/60 bg-surface-raised"
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3 border-b border-border px-4 py-3">
            <Avatar name={item.name} size="sm" />
            <Text className="flex-1 font-medium">{item.name}</Text>
          </View>
        )}
      />
    </View>
  ),
};
