import type { Meta, StoryObj } from '@storybook/react-vite';
import { DataTable, type ColumnDef } from './DataTable.host';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './html/elements.web';
import { check, until } from './story-assert';
type Row = { id: string; name: string; count: number };
const rows: Row[] = [{ id: 'a', name: 'Beta', count: 4 }, { id: 'b', name: 'Alpha', count: 8 }, { id: 'c', name: 'Gamma', count: 12 }];
const columns: ColumnDef<Row>[] = [{ accessorKey: 'name', header: 'Name' }, { accessorKey: 'count', header: 'Count' }];
const meta: Meta = { title: 'Admin/Shared DataTable host' };
export default meta;
type Story = StoryObj;

export const SortAndSelect: Story = {
  render: function Render() {
    const store = useInstanceStore(() => ({ selected: [] as string[] }));
    const selectedIds = useStore(store, state => state.selected);
    return <View style={{ width: '100%', maxWidth: 1000 }}>
      <DataTable data={rows} columns={columns} getRowId={row => row.id} layout="columns" pageSize={2}
        caption="Shared data table" selection={{ selectedIds, onSelectedIdsChange: selected => store.setState({ selected }) }} />
    </View>;
  },
  play: async ({ canvasElement }) => {
    const sort = canvasElement.querySelector<HTMLButtonElement>('button[aria-label="Sort by name"]');
    check(Boolean(sort), 'host has sort button');
    sort?.click();
    await until(() => canvasElement.querySelector('th[aria-sort="ascending"]') !== null, 'sort is announced');
    const next = canvasElement.querySelector<HTMLButtonElement>('button[aria-label="Next page"]');
    check(Boolean(next), 'host has pagination');
    next?.click();
    await until(() => canvasElement.textContent?.includes('Page 2 of 2') === true, 'page change');
  },
};
