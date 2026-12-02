import type { Meta, StoryObj } from '@storybook/react-vite';
import { KeyValueList } from './KeyValueList';
import { CopyButton } from './CopyButton';
import { Timestamp } from './Timestamp';
import { View } from './tw';

const meta = { title: 'UI/KeyValueList' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** One column of pairs. */
export const Default: Story = {
  render: () => (
    <View className="w-96 p-4">
      <KeyValueList
        columns={1}
        items={[
          { key: 'id', label: 'Member id', value: 'usr_01JX4K2' },
          { key: 'joined', label: 'Joined', value: <Timestamp at={Date.now() - 90 * 24 * 3600_000} format="absolute" /> },
          { key: 'consent', label: 'Consent status', value: 'Pending' },
        ]}
      />
    </View>
  ),
};

/** Pair actions: a copy affordance beside the id. */
export const WithActions: Story = {
  render: () => (
    <View className="w-96 p-4">
      <KeyValueList
        columns={1}
        items={[
          { key: 'id', label: 'Member id', value: 'usr_01JX4K2', action: <CopyButton value="usr_01JX4K2" label="Copy Member id" /> },
          { key: 'order', label: 'Order id', value: 'ord_99ZZ1', action: <CopyButton value="ord_99ZZ1" label="Copy Order id" /> },
        ]}
      />
    </View>
  ),
};

/** Two columns above 600 px of pane width. */
export const TwoColumns: Story = {
  render: () => (
    <View className="max-w-3xl p-4">
      <KeyValueList
        columns={2}
        items={[
          { key: 'id', label: 'Member id', value: 'usr_01JX4K2' },
          { key: 'joined', label: 'Joined', value: '12 Mar 2026' },
          { key: 'consent', label: 'Consent status', value: 'Pending' },
          { key: 'items', label: 'Items', value: '3' },
        ]}
      />
    </View>
  ),
};

/** A null value renders the TODO(canon) badge. */
export const TodoCanon: Story = {
  render: () => (
    <View className="w-96 p-4">
      <KeyValueList
        columns={1}
        items={[
          { key: 'bloodline', label: 'Bloodline', value: 'Kingsbridge' },
          { key: 'canon', label: 'Canon arc', value: null },
        ]}
      />
    </View>
  ),
};

/** States: populated, a value still to be written (the TODO badge) and a pair with an action. KeyValueList has no empty, loading or error state; its screen owns those. */
export const States: Story = {
  render: () => (
    <View className="w-96 gap-6 p-4">
      <KeyValueList
        columns={1}
        items={[
          { key: 'id', label: 'Member id', value: 'usr_01JX4K2', action: <CopyButton value="usr_01JX4K2" label="Copy Member id" /> },
          { key: 'consent', label: 'Consent status', value: 'Pending' },
          { key: 'canon', label: 'Canon arc', value: null },
        ]}
      />
    </View>
  ),
};
