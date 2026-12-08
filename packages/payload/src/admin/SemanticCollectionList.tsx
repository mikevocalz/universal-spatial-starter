'use client';
import type { ListViewClientProps, User } from 'payload';
import { DefaultListView, SelectAll, SelectRow, useConfig, useListDrawerContext, useListQuery, useTableColumns } from '@payloadcms/ui';
import { DataTable, type ColumnDef } from '@acme/ui/admin/table';
import type { ReactNode } from 'react';

type ListDoc = Record<string, unknown> & { id: string | number; _isLocked?: boolean; _userEditing?: User };
type ListRow = { id: string; index: number; doc: ListDoc };

/**
 * Payload still owns the authorized result set, rendered cells, sort headings,
 * query controls, locks, bulk actions and page controls. The existing shared
 * TanStack table only renders this page. Never query documents a second time.
 */
function CollectionTable({ collectionSlug, enableRowSelections, fallback }: { collectionSlug: ListViewClientProps['collectionSlug']; enableRowSelections?: boolean; fallback: ReactNode }) {
  const { data } = useListQuery();
  const { columns } = useTableColumns();
  const { getEntityConfig } = useConfig();
  const collection = getEntityConfig({ collectionSlug });
  const titleField = collection?.admin?.useAsTitle ?? 'id';
  const docs = (data?.docs ?? []) as ListDoc[];
  const active = columns.filter(column => column.active && column.accessor !== '_select');
  // During a server transition, do not zip differently sized cells and docs.
  if (!active.length || active.some(column => column.renderedCells.length !== docs.length)) return fallback;
  const rows: ListRow[] = docs.map((doc, index) => ({ id: String(doc.id), index, doc }));
  const definitions: ColumnDef<ListRow>[] = active.map(column => ({
    id: column.accessor,
    header: () => column.Heading,
    cell: ({ row }) => column.renderedCells[row.original.index],
  }));
  if (enableRowSelections) definitions.unshift({
    id: 'payload-selection',
    header: () => <SelectAll />,
    cell: ({ row }) => {
      const value = row.original.doc[titleField];
      const name = typeof value === 'string' && value.trim() ? value : row.original.id;
      return <SelectRow rowData={row.original.doc} rowIndex={row.original.index} selectRowLabel={`Select ${name}`} />;
    },
  });
  return <DataTable data={rows} columns={definitions} caption={typeof collection?.labels?.plural === 'string' ? collection.labels.plural : 'Collection documents'} layout="columns"
    sortable={false} getRowId={row => row.id} />;
}

/** Ordinary collection lists opt in; special Payload views retain their native behavior. */
export function SemanticCollectionList(props: ListViewClientProps) {
  const { isInDrawer } = useListDrawerContext();
  const { isGroupingBy, orderableFieldName } = useListQuery();
  if (props.viewType !== 'list' || props.groupedData || props.hierarchyData || isGroupingBy || isInDrawer || orderableFieldName) {
    return <DefaultListView {...props} />;
  }
  return <DefaultListView {...props} Table={<CollectionTable collectionSlug={props.collectionSlug} enableRowSelections={props.enableRowSelections} fallback={props.Table} />} />;
}
