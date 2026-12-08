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

/** States in the admin host: populated, loading, empty and error. */
export const States: Story = {
  render: () => (
    <View style={{ width: '100%', maxWidth: 1000, display: 'grid', gap: 24 }}>
      <DataTable data={rows} columns={columns} getRowId={row => row.id} layout="columns" caption="Counts" />
      <DataTable data={[]} columns={columns} layout="columns" caption="Counts loading" loading loadingRows={2} />
      <DataTable data={[]} columns={columns} layout="columns" caption="Counts, none" emptyText="No entries yet." />
      <DataTable data={[]} columns={columns} layout="columns" caption="Counts, failed" errorState="Couldn't load the counts. Try again." />
    </View>
  ),
};

export const LinkedCompactRecords: Story = {
  render: () => (
    <View style={{ maxWidth: 320 }}>
      {['Customer orders', 'Recent orders'].map(caption => (
        <DataTable key={caption} caption={caption} layout="auto" data={rows.slice(0, 1)}
          columns={[columns[0]!, { ...columns[1]!, meta: { priority: 3 } }]}
          getRowId={row => row.id} getRowHref={row => '/orders/' + row.id} />
      ))}
    </View>
  ),
  play: async ({ canvasElement }) => {
    await until(() => canvasElement.querySelectorAll('button[aria-expanded]').length === 2, 'compact details controls');
    const [first, second] = canvasElement.querySelectorAll<HTMLButtonElement>('button[aria-expanded]');
    check(first && second, 'both tables have details');
    check(!first.closest('a'), 'expanding a record must not follow its row link');
    check(first.getAttribute('aria-controls') !== second.getAttribute('aria-controls'), 'each table owns its detail region');
    first.click();
    await until(() => first.getAttribute('aria-expanded') === 'true', 'details open');
    check(second.getAttribute('aria-expanded') === 'false', 'the other table stays collapsed');
    check(canvasElement.querySelector('a[href="/orders/a"]'), 'order navigation stays available');
  },
};

export const SortCompactRecords: Story = {
  render: () => <DataTable layout="records" data={rows} columns={columns} caption="Orders" getRowId={row => row.id} />,
  play: async ({ canvasElement }) => {
    const sortButton = (label: string) => canvasElement.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
    sortButton('Sort Orders')?.click();
    await until(() => !!sortButton('Sort by name'), 'record sort choices open');
    sortButton('Sort by name')?.click();
    await until(() => !!sortButton('Sort by name, sorted ascending'), 'ascending record sort is announced');
    sortButton('Sort by name, sorted ascending')?.click();
    await until(() => !!sortButton('Sort by name, sorted descending'), 'descending record sort is announced');
  },
};
