'use client';
import { Platform } from 'react-native';
import { Link, Table, TableHeader, TableBody, TableRow, TableCell, TableHeaderCell, TableCaption, VisuallyHidden } from './html';
import { View, Text, Pressable } from './tw';
import { ScrollView } from './scroll-view';
import { Checkbox } from './Checkbox';
import type { RowData } from '@tanstack/react-table';
import { DataTableCore, type DataTableParts, type ColumnDef as CoreColumnDef, type DataTableProps as CoreProps, type DataTableMode as CoreMode, type DataTableSelection as CoreSelection, type SortState as CoreSort } from './data-table-core';
export type ColumnDef<T extends RowData, TValue = unknown> = CoreColumnDef<T, TValue>;
export type DataTableProps<T extends RowData> = CoreProps<T>;
export type DataTableMode<T extends RowData> = CoreMode<T>;
export type DataTableSelection = CoreSelection;
export type SortState = CoreSort;

const MeasureView: DataTableParts['MeasureView'] = ({ onMeasure, ...props }) => <View {...props} onLayout={event => onMeasure(event.nativeEvent.layout.width)} />;
const parts: DataTableParts = { View, MeasureView, Text, Pressable, ScrollView, Link, Table, TableHeader, TableBody, TableRow, TableCell, TableHeaderCell, TableCaption, VisuallyHidden, Checkbox, ios: Platform.OS === 'ios' };
export function DataTable<T extends RowData>(props: DataTableProps<T>) { return <DataTableCore {...props} parts={parts} />; }
