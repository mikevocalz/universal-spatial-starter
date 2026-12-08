'use client';
import { tv } from 'tailwind-variants';
import {
  createSortedRowModel,
  flexRender,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef as TanStackColumnDef,
  type Header as TanStackHeader,
  type Row as TanStackRow,
  type RowData,
  type SortingState,
  type Updater,
} from '@tanstack/react-table';
import { useInstanceStore, useStore } from './use-instance-store';
import { presetTone, type ChartTone } from './preset/series';
import type { Preset } from './preset/presets';
import { useCallback, useId, type ComponentType, type ReactNode } from 'react';

/**
 * The kit's table. The default is the ATELIER face (`surface="page"`, tone
 * `ink`): a `surface-raised` body in a `border` edge, the header band on
 * `surface-sunken` over a `structure` rule, `structure` cell rules,
 * `text`/`text-muted` type, sort glyphs in `text-muted` with the active
 * column in `text`, and `accent` only on the selected row. A neon `color`
 * or `preset`, or `surface="night"`, opts into NeonBlade's NeonTable
 * scoreboard (tone title bar on a plate, night body, cornice brackets, a
 * tone bar along the hovered row), kept for the labs routes. Ported from
 * NeonBlade UI (MIT, see THIRD-PARTY-NOTICES.md).
 */
const dataTable = /*#__PURE__*/ tv({
  slots: {
    root: 'relative w-full overflow-hidden border-2',
    titleBar: 'px-4 py-3',
    titleText: 'font-display text-lg',
    titlePlate: 'flex h-1.5',
    headRow: 'flex-row border-b-2',
    headCell: 'flex-1 p-3 text-left font-display text-xs',
    headButton: 'flex-row items-center gap-1.5',
    headLabel: 'font-display text-xs',
    sortGlyph: 'text-xs',
    row:
      'flex-row border-b border-l-4 border-l-transparent transition-colors duration-fast ' +
      'motion-reduce:transition-none',
    rowSelected: '',
    cell: 'flex-1 justify-center p-3 text-sm',
    divider: 'border-r',
    empty: 'items-center p-8',
    emptyText: 'font-display text-sm',
    skeleton: 'h-3 w-3/4 rounded-sm',
    corner: 'absolute flex h-4 w-4',
    pager: 'flex-row items-center justify-between gap-3 border-t-2 px-3 py-2',
    pagerText: 'text-xs',
    pagerButton: 'min-h-11 justify-center rounded-control border-2 px-3 disabled:opacity-40',
    pagerLabel: 'text-sm font-semibold',
    // Wide enough for the kit Checkbox each platform draws with its label
    // hidden: the 32 px neon box (web, PICO, Quest), the 48 dp Material box
    // (Android) or the SwiftUI switch (iOS, 51 pt).
    selectCell: 'w-16 items-center justify-center px-2 py-1',
    record: 'gap-2 p-4',
    recordField: 'gap-0.5',
    recordLabel: 'font-display text-xs',
    detailsButton: 'min-h-11 flex-row items-center gap-2 self-start px-1',
    detailsLabel: 'font-display text-xs underline',
    // One cell spans every column in the records layout.
    recordCell: 'flex-1 p-0',
  },
  variants: {
    surface: {
      night: {
        root: 'border-ink-800 bg-ink-950 text-silver-100',
        titleText: 'text-ink-950',
        headRow: 'border-l-4 border-l-transparent bg-ink-900',
        headCell: 'text-silver-300',
        headLabel: 'text-silver-300',
        row: 'border-b-ink-800',
        cell: 'text-silver-100',
        divider: 'border-ink-800',
        emptyText: 'text-silver-400',
        skeleton: 'bg-ink-800',
        pager: 'border-ink-800 bg-ink-900',
        pagerText: 'text-silver-400',
        pagerButton: 'border-ink-700 bg-ink-950',
        pagerLabel: 'text-silver-100',
        recordLabel: 'text-silver-400',
        detailsLabel: 'text-silver-200',
      },
      page: {
        root: 'border-border bg-surface-raised text-text',
        titleText: 'text-text',
        headRow: 'bg-surface-sunken',
        headCell: 'text-text-muted',
        headLabel: 'text-text-muted',
        row: 'border-b-structure',
        cell: 'text-text',
        divider: 'border-structure',
        emptyText: 'text-text-muted',
        skeleton: 'bg-surface-sunken',
        pager: 'border-border bg-surface-sunken',
        pagerText: 'text-text-muted',
        pagerButton: 'border-border-strong bg-surface-raised',
        pagerLabel: 'text-text',
        recordLabel: 'text-text-muted',
        detailsLabel: 'text-text',
      },
    },
    tone: {
      // ATELIER: rules in `structure`, sort marks in the text steps, and
      // `accent` only on the selected row (selection and focus are its jobs).
      ink: { titleBar: 'bg-surface-sunken', titlePlate: 'bg-structure', headRow: 'border-b-structure', row: 'hover:bg-surface-sunken', rowSelected: 'bg-accent/10', sortGlyph: 'text-text-muted', corner: 'border-structure', titleText: 'text-text' },
      orange: { titleBar: 'bg-orange-500', titlePlate: 'bg-orange-800', headRow: 'border-b-orange-500', row: 'hover:border-l-orange-500 hover:bg-orange-500/10', rowSelected: 'border-l-orange-500 bg-orange-500/10', sortGlyph: 'text-orange-400', corner: 'border-orange-500' },
      royal: { titleBar: 'bg-royal-500', titlePlate: 'bg-royal-800', headRow: 'border-b-royal-500', row: 'hover:border-l-royal-400 hover:bg-royal-500/15', rowSelected: 'border-l-royal-500 bg-royal-500/10', sortGlyph: 'text-royal-300', corner: 'border-royal-500', titleText: 'text-white' },
      carolina: { titleBar: 'bg-carolina-500', titlePlate: 'bg-carolina-800', headRow: 'border-b-carolina-500', row: 'hover:border-l-carolina-500 hover:bg-carolina-500/10', rowSelected: 'border-l-carolina-500 bg-carolina-500/10', sortGlyph: 'text-carolina-300', corner: 'border-carolina-500' },
      leaf: { titleBar: 'bg-leaf-500', titlePlate: 'bg-leaf-800', headRow: 'border-b-leaf-500', row: 'hover:border-l-leaf-500 hover:bg-leaf-500/10', rowSelected: 'border-l-leaf-500 bg-leaf-500/10', sortGlyph: 'text-leaf-300', corner: 'border-leaf-500' },
      // Night title text: white on apple-500 is 3.96:1, under 4.5 for an 18px title.
      apple: { titleBar: 'bg-apple-500', titlePlate: 'bg-apple-800', headRow: 'border-b-apple-500', row: 'hover:border-l-apple-500 hover:bg-apple-500/10', rowSelected: 'border-l-apple-500 bg-apple-500/10', sortGlyph: 'text-apple-300', corner: 'border-apple-500' },
    },
    compact: {
      true: { headCell: 'px-3 py-2', cell: 'px-3 py-2' },
      false: {},
    },
  },
  defaultVariants: { surface: 'page', tone: 'ink', compact: false },
});

// Corner brackets: the cornice at each corner of the night table.
const CORNERS = [
  'left-0 top-0 border-l-4 border-t-4',
  'right-0 top-0 border-r-4 border-t-4',
  'bottom-0 left-0 border-b-4 border-l-4',
  'bottom-0 right-0 border-b-4 border-r-4',
] as const;

// V9 requires the feature set to be explicit. Keep it module-stable so every
// table instance shares the same feature definition and only sorting code is
// bundled.
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns,
});

export type ColumnDef<T extends RowData, TValue = unknown> =
  TanStackColumnDef<typeof features, T, TValue>;

declare module '@tanstack/react-table' {
  // Column metadata the kit's table reads: which
  // columns drop first at narrow pane widths and which run right-aligned.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- an augmentation repeats the library's type parameters even when unused
  interface ColumnMeta<TFeatures, TData extends RowData, TValue> {
    /** 1 never drops; 2–4 drop progressively below ~820 px of pane width. Default 1. */
    priority?: 1 | 2 | 3 | 4;
    /** 'end' right-aligns the cell; numbers take it. Default 'start'. */
    align?: 'start' | 'end';
  }
}

/** Server-side sort state: which column and direction the server applied. */
export type SortState = { columnId: string; direction: 'asc' | 'desc' } | undefined;

/** Row selection for tables with a bulk action. */
export interface DataTableSelection {
  selectedIds: readonly string[];
  onSelectedIdsChange: (ids: string[]) => void;
}

/** Where the rows come from. */
export type DataTableMode<T extends RowData> =
  | { kind: 'client'; pageSize?: number }
  | {
      kind: 'server';
      /** The sort the server applied; drives the glyph and `aria-sort`. */
      sort: SortState;
      /** Ask the server for the next sort (toggle semantics on the clicked column). */
      onSortChange: (next: SortState) => void;
      /** The server's rows for this page; overrides `data`. */
      rows: T[];
      /** Zero-based server page and authoritative total. Never slice server rows. */
      pagination?: { page: number; pageSize: number; totalRows: number; onPageChange: (page: number) => void };
    };

const PRESETS: Record<string, ChartTone> = { cyan: 'carolina', pink: 'apple', green: 'leaf' };

/** Pane width below which `layout="auto"` renders record rows. */
const RECORDS_BELOW = 600;
/** Pane widths at which `priority` 2/3/4 columns reappear in columns layout. */
const PRIORITY_MIN_WIDTH: Record<number, number> = { 2: 640, 3: 760, 4: 880 };

export interface DataTableProps<T extends RowData> {
  /** Client-mode rows. Ignored when `mode.kind === 'server'` (mode carries them). */
  data?: T[];
  columns: ColumnDef<T, unknown>[];
  /** The table's name. Visually hidden by default. */
  caption?: string;
  /** Show the caption instead of hiding it. Default false. */
  showCaption?: boolean;
  /**
   * 'auto' (default): record rows below 600 px of pane width, priority
   * columns above. 'columns': always the column grid. 'records': always
   * record rows.
   */
  layout?: 'auto' | 'columns' | 'records';
  /** Client sort + in-memory paging (default) or server-driven rows/sort. */
  mode?: DataTableMode<T>;
  /** Stable id per row; needed for `getRowHref`, `selectedRowId` and `selection`. */
  getRowId?: (row: T) => string;
  /** Whole row is one link; `selectedRowId` sets `aria-current` on it. */
  getRowHref?: (row: T) => string;
  /** The open record's row id: selection bar, tint and `aria-current="page"`. */
  selectedRowId?: string;
  /** Checkbox column for bulk actions. */
  selection?: DataTableSelection;
  /** Replaces `emptyText` when there are no rows. */
  emptyState?: ReactNode;
  /** Replaces the body when the server read failed. */
  errorState?: ReactNode;
  /** Enable click-to-sort headers (client) / sort buttons (server). Default true. */
  sortable?: boolean;
  /** 'page' (default) is the ATELIER face on the semantic tokens; 'night' is the NeonBlade scoreboard, labs only. */
  surface?: 'night' | 'page';
  /** Kept for callers: both names render the kit's scoreboard table. */
  variant?: 'default' | 'neon';
  /** Heading bar above the table (night surface only). */
  title?: string;
  /** Neon accent, labs only: a tone family or a NeonBlade preset (cyan, pink, green). Default none: the ATELIER `ink` face. */
  color?: ChartTone | 'cyan' | 'pink' | 'green';
  /** Neon accent by preset, labs only. Default none: the ATELIER `ink` face. */
  preset?: Preset;
  /** Tone bar and tint on the hovered row. Default true. */
  rowHover?: boolean;
  /** Alternate row shading. Default false. */
  striped?: boolean;
  /** Tighter rows. Default false. */
  compact?: boolean;
  /** Lines between columns. Default true. */
  grid?: boolean;
  /** Corner brackets (night surface only). Default true. */
  corners?: boolean;
  /** Rows per page in client mode; 0 shows every row. Default 0. Prefer `mode`. */
  pageSize?: number;
  /** Shown when there are no rows and no `emptyState`. Default "No rows yet". */
  emptyText?: string;
  /** Placeholder rows instead of data. Default false. */
  loading?: boolean;
  /** Placeholder row count. Default 5. */
  loadingRows?: number;
  /**
   * Media radius on the shell (`rounded-media`, 10px), rows clipped to it.
   * Default true. False is the square shell with the night cornice brackets,
   * kept for the labs routes only.
   */
  rounded?: boolean;
  className?: string;
}

// The same declarations as Tailwind's `sr-only`, applied to the records-mode
// header row so it still exists for assistive tech.
const VISUALLY_HIDDEN_ROW = {
  position: 'absolute' as const, width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden' as const, whiteSpace: 'nowrap' as const, borderWidth: 0,
};


// The same TanStack table and rendering logic is used on the universal kit
// and on the DOM-only Payload/Medusa hosts. Only the platform elements and
// measurement differ; the native runtime never enters the host import graph.
type Basic = { children?: ReactNode; className?: string; 'aria-hidden'?: boolean };
export interface DataTableParts {
  host?: boolean;
  ios?: boolean;
  View: ComponentType<Basic & { nativeID?: string; pointerEvents?: 'none' }>;
  MeasureView: ComponentType<Basic & { onMeasure: (width: number) => void }>;
  Text: ComponentType<Basic & { role?: 'heading'; 'aria-level'?: number }>;
  Pressable: ComponentType<Basic & { onPress: () => void; disabled?: boolean; role?: 'button'; 'aria-label'?: string; 'aria-expanded'?: boolean; 'aria-controls'?: string }>;
  ScrollView: ComponentType<Basic & { horizontal?: boolean; showsHorizontalScrollIndicator?: boolean; contentContainerClassName?: string }>;
  Link: ComponentType<Basic & { href: string; 'aria-current'?: 'page' }>;
  Table: ComponentType<Basic & { 'aria-busy'?: boolean; style?: { minWidth: number } }>;
  TableHeader: ComponentType<Basic>;
  TableBody: ComponentType<Basic>;
  TableRow: ComponentType<Basic & { style?: typeof VISUALLY_HIDDEN_ROW }>;
  TableCell: ComponentType<Basic & { colSpan?: number }>;
  TableHeaderCell: ComponentType<Basic & { 'aria-sort'?: 'ascending' | 'descending' | 'none' }>;
  TableCaption: ComponentType<Basic>;
  VisuallyHidden: ComponentType<{ children?: ReactNode }>;
  Checkbox: ComponentType<{ label: string; checked: boolean; onChange: (value: boolean) => void; indeterminate?: boolean; hideLabel?: boolean; tone?: ChartTone; className?: string }>;
}

// Headless @tanstack/react-table rendered through the semantic table
// primitives (real <table> on web, role-mapped views on native).
// Sorting, page, pane width and expanded rows live in per-instance zustand
// stores (repo rule: no useState for component state).
export function DataTableCore<T extends RowData>({
  parts,
  data,
  columns,
  caption,
  showCaption = false,
  layout = 'auto',
  mode,
  getRowId,
  getRowHref,
  selectedRowId,
  selection,
  emptyState,
  errorState,
  sortable = true,
  surface = 'page',
  variant: _variant,
  title,
  color,
  preset,
  rowHover = true,
  striped = false,
  compact = false,
  grid: gridProp,
  corners = true,
  pageSize: pageSizeProp = 0,
  emptyText = 'No rows yet',
  loading = false,
  loadingRows = 5,
  className, rounded = true,
}: DataTableProps<T> & { parts: DataTableParts }) {
  const { View, MeasureView, Text, Pressable, ScrollView, Link, Table, TableHeader, TableBody, TableRow, TableCell, TableHeaderCell, TableCaption, VisuallyHidden, Checkbox } = parts;
  const tableId = useId();
  const server = mode?.kind === 'server' ? mode : undefined;
  const rows_ = server ? server.rows : (data ?? []);
  const pageSize = server ? 0 : mode?.kind === 'client' && mode.pageSize !== undefined ? mode.pageSize : pageSizeProp;
  const serverPaging = server?.pagination;

  const store = useInstanceStore<{ sorting: SortingState; page: number; expanded: string[]; paneWidth: number; sortOpen: boolean }>(
    () => ({ sorting: [], page: 0, expanded: [], paneWidth: 1024, sortOpen: false }),
  );
  const sorting = useStore(store, (s) => s.sorting);
  const page = useStore(store, (s) => s.page);
  const sortOpen = useStore(store, s => s.sortOpen);
  const expanded = useStore(store, (s) => s.expanded);
  const onSortingChange = (updater: Updater<SortingState>) =>
    store.setState((s) => ({
      sorting: typeof updater === 'function' ? updater(s.sorting) : updater,
      page: 0,
    }));

  // The pane width drives layout="auto" and the column-priority drops.
  const paneWidth = useStore(store, (state) => state.paneWidth);
  const onMeasure = useCallback((width: number) => { if (Number.isFinite(width) && width > 0 && store.getState().paneWidth !== width) store.setState({ paneWidth: width }); }, [store]);
  const recordsLayout = layout === 'records' || (layout === 'auto' && paneWidth < RECORDS_BELOW);

  const table = useTable({
    features,
    data: rows_,
    columns,
    // Server mode hands back sorted rows: keep the local sort state empty so
    // the sorted row model is a pass-through; header clicks go to onSortChange.
    state: { sorting: server ? [] : sorting },
    onSortingChange,
    enableSorting: sortable,
  });

  // No colour and no preset is the ATELIER face; either one opts into a neon tone.
  const neonTone: ChartTone | undefined = color ? (PRESETS[color] ?? (color as ChartTone)) : preset ? presetTone(preset) : undefined;
  const tone = neonTone ?? 'ink';
  const s = dataTable({ tone, compact, surface });
  const classFor = (slot: string, value: string) => parts.host ? value + ' acme-dt-' + slot : value;
  const rowLinkClass = surface === 'night' ? 'no-underline text-silver-100' : 'no-underline text-text';
  const showGrid = gridProp ?? true;
  const rows = table.getRowModel().rows;
  const pages = serverPaging ? Math.max(1, Math.ceil(serverPaging.totalRows / Math.max(1, serverPaging.pageSize))) : pageSize > 0 ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;
  const current = Math.min(Math.max(0, serverPaging?.page ?? page), pages - 1);
  const visible = pageSize > 0 ? rows.slice(current * pageSize, current * pageSize + pageSize) : rows;

  // Column-priority drops: a column with meta.priority p renders only when the
  // pane is wide enough for it. Priority 1 never drops.
  const leafColumns = table.getAllLeafColumns();
  const visibleLeafIds = new Set(
    leafColumns
      .filter((col) => {
        const priority = col.columnDef.meta?.priority ?? 1;
        return recordsLayout || paneWidth >= (PRIORITY_MIN_WIDTH[priority] ?? 0);
      })
      .map((col) => col.id),
  );
  const columnCount = visibleLeafIds.size + (selection ? 1 : 0);
  const setPage = (next: number) => {
    const target = Math.min(Math.max(0, next), pages - 1);
    if (serverPaging) serverPaging.onPageChange(target);
    else store.setState({ page: target });
  };

  const toggleExpanded = (id: string) =>
    store.setState((s) => ({
      expanded: s.expanded.includes(id) ? s.expanded.filter((e) => e !== id) : [...s.expanded, id],
    }));

  // Server sort toggle: asc -> desc -> cleared, same as the client tri-state.
  const onHeaderPress = (columnId: string, canSort: boolean, toggle: () => void) => {
    if (!canSort) return;
    if (!server) { toggle(); return; }
    const cur = server.sort;
    const next: SortState =
      !cur || cur.columnId !== columnId
        ? { columnId, direction: 'asc' }
        : cur.direction === 'asc'
          ? { columnId, direction: 'desc' }
          : undefined;
    server.onSortChange(next);
  };

  type ColumnHeader = TanStackHeader<typeof features, T, unknown>;
  const sortDirection = (header: ColumnHeader) => server
    ? (server.sort?.columnId === header.column.id ? server.sort.direction : false)
    : header.column.getIsSorted();
  const sortButton = (header: ColumnHeader) => {
    const sorted = sortDirection(header);
    const label = flexRender(header.column.columnDef.header, header.getContext());
    const sortLabel = recordsLayout && sorted
      ? `Sort by ${header.column.id}, sorted ${sorted === 'asc' ? 'ascending' : 'descending'}`
      : `Sort by ${header.column.id}`;
    return (
      <Pressable key={header.id} onPress={() => onHeaderPress(header.column.id, true, () => header.column.toggleSorting())}
        aria-label={sortLabel} className={classFor('headButton', s.headButton())}>
        <Text className={classFor('headLabel', s.headLabel({ className: sorted && !neonTone ? 'text-text' : undefined }))}>{label}</Text>
        <Text className={`${classFor('sortGlyph', s.sortGlyph({ className: sorted && !neonTone ? 'text-text' : undefined }))} ${sorted || !neonTone ? '' : 'opacity-50'}`}>
          {sorted === 'asc' ? '▲' : sorted === 'desc' ? '▼' : '▲▼'}
        </Text>
      </Pressable>
    );
  };
  const compactSorts = recordsLayout && sortable
    ? table.getLeafHeaders().filter(header => !header.isPlaceholder && header.column.getCanSort())
    : [];
  const headerCell = (header: ColumnHeader, i: number, total: number) => {
    const sorted = sortDirection(header);
    const divided = showGrid && i < total - 1;
    const ariaSort = sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none';
    return (
      <TableHeaderCell key={header.id} aria-sort={sortable ? ariaSort : undefined} className={`${classFor('headCell', s.headCell())} ${divided ? classFor('divider', s.divider()) : ''}`}>
        {!recordsLayout && sortable && header.column.getCanSort() ? sortButton(header)
          : header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
      </TableHeaderCell>
    );
  };

  // The kit Checkbox, so each platform draws its own control (Checkbox.web,
  // .ios, .android); the label is the accessible name only.
  const selectBox = (checked: boolean, onChange: () => void, label: string, indeterminate = false) => (
    <Checkbox
      hideLabel
      label={label}
      checked={checked}
      indeterminate={indeterminate}
      onChange={onChange}
      tone={neonTone}
      // The neon box's root is self-start; the cell centres it.
      className="self-center"
    />
  );

  // A row's box is named after the row's first cell when that is plain text,
  // so a screen reader hears "Select usr_01JX4K2", not "Select row" each time.
  const rowSelectLabel = (row: TanStackRow<typeof features, T>) => {
    const first = row.getAllCells()[0]?.getValue();
    return typeof first === 'string' || typeof first === 'number' ? `Select ${first}` : 'Select row';
  };

  const allIds = visible.map((row) => getRowId?.(row.original) ?? row.id);
  const allSelected = !!selection && allIds.length > 0 && allIds.every((id) => selection.selectedIds.includes(id));
  const someSelected = !!selection && !allSelected && allIds.some((id) => selection.selectedIds.includes(id));
  const toggleAll = () => {
    if (!selection) return;
    selection.onSelectedIdsChange(
      allSelected ? selection.selectedIds.filter((id) => !allIds.includes(id)) : [...new Set([...selection.selectedIds, ...allIds])],
    );
  };

  // Row chrome shared by both layouts: selection state, tint, hover, link.
  const rowState = (row: TanStackRow<typeof features, T>, r: number) => {
    const id = getRowId?.(row.original) ?? row.id;
    const selected = selectedRowId === id || (!!selection && selection.selectedIds.includes(id));
    const hover = rowHover && !selected ? '' : 'hover:border-l-transparent';
    const cls = `${classFor('row', s.row())} ${striped && r % 2 ? (surface === 'night' ? 'bg-ink-900' : 'bg-surface-sunken') : ''} ${selected ? classFor('rowSelected', s.rowSelected()) : ''} ${hover}`;
    return { id, selected, cls };
  };

  const selectionCell = (row: TanStackRow<typeof features, T>) => {
    if (!selection) return null;
    const { id } = rowState(row, 0);
    const checked = selection.selectedIds.includes(id);
    return (
      <TableCell key="__select" className={classFor('selectCell', s.selectCell({ className: parts.ios ? 'w-20' : undefined }))}>
        {selectBox(checked, () => {
          selection.onSelectedIdsChange(
            checked ? selection.selectedIds.filter((x) => x !== id) : [...selection.selectedIds, id],
          );
        }, rowSelectLabel(row))}
      </TableCell>
    );
  };

  // Record rows print each column's header as the field label; the header
  // template needs its own context, so the headers are indexed by column id.
  const headerById = new Map(
    table.getHeaderGroups().flatMap((g) => g.headers).map((h) => [h.column.id, h]),
  );
  const recordLabel = (cell: TanStackRow<typeof features, T>['getAllCells'] extends () => (infer C)[] ? C : never) => {
    const header = headerById.get(cell.column.id);
    return header ? flexRender(header.column.columnDef.header, header.getContext()) : null;
  };

  const recordFields = (row: TanStackRow<typeof features, T>) => {
    const cells = row.getAllCells().filter((cell) => visibleLeafIds.has(cell.column.id));
    const main = cells.filter((c) => (c.column.columnDef.meta?.priority ?? 1) <= 2);
    const rest = cells.filter((c) => (c.column.columnDef.meta?.priority ?? 1) > 2);
    return { main, rest };
  };

  const recordBlock = (row: TanStackRow<typeof features, T>, href: string | undefined) => {
    const { id } = rowState(row, 0);
    const { main, rest } = recordFields(row);
    const isOpen = expanded.includes(id);
    const detailsId = tableId + '-row-' + id;
    const fields = main.map((cell) => (
      <View key={cell.id} className={classFor('recordField', s.recordField())}>
        <Text className={classFor('recordLabel', s.recordLabel())}>{recordLabel(cell)}</Text>
        <View>{flexRender(cell.column.columnDef.cell, cell.getContext())}</View>
      </View>
    ));
    return (
      <View className={classFor('record', s.record())}>
        {href ? <Link href={href} aria-current={selectedRowId === id ? 'page' : undefined} className={rowLinkClass}>{fields}</Link> : fields}
        {rest.length > 0 ? (
          <>
            {/* The controlled region exists at every state so aria-controls resolves. */}
            <View nativeID={detailsId}>
              {isOpen
                ? rest.map((cell) => (
                    <View key={cell.id} className={classFor('recordField', s.recordField())}>
                      <Text className={classFor('recordLabel', s.recordLabel())}>{recordLabel(cell)}</Text>
                      <View>{flexRender(cell.column.columnDef.cell, cell.getContext())}</View>
                    </View>
                  ))
                : null}
            </View>
            <Pressable
              role="button"
              aria-expanded={isOpen}
              aria-controls={detailsId}
              onPress={() => toggleExpanded(id)}
              className={classFor('detailsButton', s.detailsButton())}
            >
              <Text className={classFor('detailsLabel', s.detailsLabel())}>{isOpen ? 'Hide details' : 'Details'}</Text>
            </Pressable>
          </>
        ) : null}
      </View>
    );
  };

  const bodyRow = (row: TanStackRow<typeof features, T>, r: number) => {
    const { id, selected, cls } = rowState(row, r);
    const href = getRowHref?.(row.original);
    if (recordsLayout) {
      return (
        <TableRow key={id} className={cls}>
          {selectionCell(row)}
          <TableCell className={classFor('recordCell', s.recordCell())} colSpan={visibleLeafIds.size}>
            {recordBlock(row, href)}
          </TableCell>
        </TableRow>
      );
    }
    const cells = row.getAllCells().filter((cell) => visibleLeafIds.has(cell.column.id));
    return (
      <TableRow key={id} className={cls}>
        {selectionCell(row)}
        {cells.map((cell, c) => (
          <TableCell
            key={cell.id}
            className={`${classFor('cell', s.cell())} ${cell.column.columnDef.meta?.align === 'end' ? 'items-end text-right' : ''} ${showGrid && c < cells.length - 1 ? classFor('divider', s.divider()) : ''}`}
          >
            {href ? (
              <Link href={href} aria-current={selected && selectedRowId === id ? 'page' : undefined} className={rowLinkClass}>
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </Link>
            ) : (
              flexRender(cell.column.columnDef.cell, cell.getContext())
            )}
          </TableCell>
        ))}
      </TableRow>
    );
  };

  const body = loading ? (
    Array.from({ length: loadingRows }, (_, r) => (
      <TableRow key={`loading-${r}`} className={classFor('row', s.row())}>
        {selection ? <TableCell className={classFor('selectCell', s.selectCell({ className: parts.ios ? 'w-20' : undefined }))} /> : null}
        {Array.from({ length: recordsLayout ? 1 : visibleLeafIds.size }, (__, c) => (
          <TableCell key={c} className={`${classFor('cell', s.cell())} ${showGrid && c < visibleLeafIds.size - 1 ? classFor('divider', s.divider()) : ''}`}>
            <View aria-hidden className={classFor('skeleton', s.skeleton())} />
          </TableCell>
        ))}
      </TableRow>
    ))
  ) : errorState ? (
    <TableRow className="flex-row">
      <TableCell className={`${classFor('empty', s.empty())} flex-1`} colSpan={columnCount}>{errorState}</TableCell>
    </TableRow>
  ) : visible.length === 0 ? (
    <TableRow className="flex-row">
      <TableCell className={`${classFor('empty', s.empty())} flex-1`} colSpan={columnCount}>
        {emptyState ?? <Text className={classFor('emptyText', s.emptyText())}>{emptyText}</Text>}
      </TableCell>
    </TableRow>
  ) : (
    visible.map(bodyRow)
  );

  const grid = (
    <Table
      className="w-full flex-col"
      aria-busy={loading || undefined}
      // Computed geometry: tables keep ~112px a column and scroll sideways on phones.
      style={recordsLayout ? undefined : { minWidth: columnCount * 112 }}
    >
      {caption ? (
        <TableCaption className={showCaption ? `${classFor('emptyText', s.emptyText())} p-2 text-left` : ''}>
          {showCaption ? caption : <VisuallyHidden>{caption}</VisuallyHidden>}
        </TableCaption>
      ) : null}
      <TableHeader>
        {table.getHeaderGroups().map((headerGroup, gi) => {
          const headers = headerGroup.headers.filter((h) => visibleLeafIds.has(h.column.id));
          return (
            <TableRow key={headerGroup.id} className={classFor('headRow', s.headRow())} style={recordsLayout && gi === 0 ? VISUALLY_HIDDEN_ROW : undefined}>
              {selection ? (
                <TableHeaderCell className={classFor('selectCell', s.selectCell({ className: parts.ios ? 'w-20' : undefined }))}>
                  {selectBox(allSelected, toggleAll, 'Select all rows', someSelected)}
                </TableHeaderCell>
              ) : null}
              {headers.map((header, i) => headerCell(header, i, headers.length))}
            </TableRow>
          );
        })}
      </TableHeader>
      <TableBody>{body}</TableBody>
    </Table>
  );

  return (
    <MeasureView onMeasure={onMeasure} className={classFor('root', s.root({ className: `${rounded ? 'rounded-media overflow-hidden' : ''} ${className ?? ''} ${parts.host ? 'acme-admin acme-dt-' + surface : ''}` }))}>
      {title ? (
        <View>
          <View className={classFor('titleBar', s.titleBar())}>
            <Text role="heading" aria-level={2} className={classFor('titleText', s.titleText())}>{title}</Text>
          </View>
          <View aria-hidden className={classFor('titlePlate', s.titlePlate())} />
        </View>
      ) : null}
      {compactSorts.length > 0 && rows.length > 1 ? <View className={classFor('recordSort', 'gap-2 border-b border-border px-3 py-2')}>
        <Pressable role="button" aria-label={`Sort ${caption ?? 'records'}`} aria-expanded={sortOpen}
          aria-controls={tableId + '-sort'} className={classFor('headButton', s.headButton())}
          onPress={() => store.setState({ sortOpen: !sortOpen })}>
          <Text className={classFor('headLabel', s.headLabel())}>Sort by</Text>
        </Pressable>
        <View nativeID={tableId + '-sort'} className={classFor('sortChoices', 'flex-row flex-wrap gap-x-4')}>
          {sortOpen ? compactSorts.map(sortButton) : null}
        </View>
      </View> : null}
      {recordsLayout ? grid : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="min-w-full">
          {grid}
        </ScrollView>
      )}
      {(serverPaging || pageSize > 0) && pages > 1 ? (
        <View className={classFor('pager', s.pager())}>
          <Text className={classFor('pagerText', s.pagerText())}>{`Page ${current + 1} of ${pages}`}</Text>
          <View className="flex-row gap-2">
            <Pressable aria-label="Previous page" disabled={current === 0} onPress={() => setPage(current - 1)} className={classFor('pagerButton', s.pagerButton())}>
              <Text className={classFor('pagerLabel', s.pagerLabel())}>Previous</Text>
            </Pressable>
            <Pressable aria-label="Next page" disabled={current >= pages - 1} onPress={() => setPage(current + 1)} className={classFor('pagerButton', s.pagerButton())}>
              <Text className={classFor('pagerLabel', s.pagerLabel())}>Next</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      {corners && surface === 'night' && !rounded
        ? CORNERS.map((pos) => <View key={pos} aria-hidden pointerEvents="none" className={`${classFor('corner', s.corner())} ${pos}`} />)
        : null}
    </MeasureView>
  );
}
