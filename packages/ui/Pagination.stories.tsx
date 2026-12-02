import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pagination, type PaginationProps } from './Pagination';
import { View } from './tw';
import { useInstanceStore, useStore } from './use-instance-store';

const meta = { title: 'UI/Pagination' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const Controlled = (args: Omit<PaginationProps, 'onPageChange' | 'onPageSizeChange'>) => {
  const store = useInstanceStore(() => ({ page: args.page, size: args.pageSize }));
  const page = useStore(store, (s) => s.page);
  const size = useStore(store, (s) => s.size);
  return (
    <Pagination
      {...args}
      page={page}
      pageSize={size}
      onPageChange={(next) => store.setState({ page: next })}
      onPageSizeChange={(n) => store.setState({ size: n, page: 1 })}
    />
  );
};

const BASE: Omit<PaginationProps, 'onPageChange' | 'onPageSizeChange'> = {
  page: 2, pageCount: 25, totalCount: 1204, pageSize: 50, pageSizeOptions: [25, 50, 100],
};

/** Middle page: full status line, both buttons, page-size select. */
export const Default: Story = {
  render: () => (
    <View className="max-w-3xl p-4">
      <Controlled {...BASE} />
    </View>
  ),
};

/** Previous disabled on the first page. */
export const FirstPage: Story = {
  render: () => (
    <View className="max-w-3xl p-4">
      <Controlled {...BASE} page={1} />
    </View>
  ),
};

/** Next disabled on the last page. */
export const LastPage: Story = {
  render: () => (
    <View className="max-w-3xl p-4">
      <Controlled {...BASE} page={25} />
    </View>
  ),
};

/** Narrow container: the compact form — Previous/Next plus "Page N of M". */
export const Compact: Story = {
  render: () => (
    <View className="w-80 p-4">
      <Controlled {...BASE} />
    </View>
  ),
};

/** States: middle page, first page (Previous disabled), last page (Next disabled) and an empty result set. Pagination has no loading or error state; the table above it shows those. */
export const States: Story = {
  render: () => (
    <View className="max-w-3xl gap-4 p-4">
      <Controlled {...BASE} />
      <Controlled {...BASE} page={1} />
      <Controlled {...BASE} page={25} />
      <Controlled page={1} pageCount={1} totalCount={0} pageSize={50} pageSizeOptions={[25, 50, 100]} />
    </View>
  ),
};
