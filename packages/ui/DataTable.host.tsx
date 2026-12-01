/// <reference path="./html/styles.d.ts" />
'use client';
import { useEffect, useRef } from 'react';
import { View as DomView, Text, Button, Input, Link, Table, TableHeader, TableBody, TableRow, TableCell, TableHeaderCell, TableCaption } from './html/elements.web';
import './html/host.css';
import type { RowData } from '@tanstack/react-table';
import { DataTableCore, type DataTableParts, type ColumnDef as CoreColumnDef, type DataTableProps as CoreProps, type DataTableMode as CoreMode, type DataTableSelection as CoreSelection, type SortState as CoreSort } from './data-table-core';
export type ColumnDef<T extends RowData, TValue = unknown> = CoreColumnDef<T, TValue>;
export type DataTableProps<T extends RowData> = CoreProps<T>;
export type DataTableMode<T extends RowData> = CoreMode<T>;
export type DataTableSelection = CoreSelection;
export type SortState = CoreSort;

const View: DataTableParts['View'] = ({ nativeID, pointerEvents, ...props }) => <DomView {...props} id={nativeID} style={pointerEvents ? { pointerEvents } : undefined} />;
const MeasureView: DataTableParts['MeasureView'] = ({ onMeasure, ...props }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => onMeasure(element.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [onMeasure]);
  return <DomView {...props} ref={ref} />;
};
const Pressable: DataTableParts['Pressable'] = ({ onPress, ...props }) => <Button {...props} type="button" onClick={onPress} />;
const ScrollView: DataTableParts['ScrollView'] = ({ children, className }) => <DomView className={'acme-dt-scroll ' + (className ?? '')}>{children}</DomView>;
const VisuallyHidden: DataTableParts['VisuallyHidden'] = ({ children }) => <Text className="acme-dt-sr-only">{children}</Text>;
const Checkbox: DataTableParts['Checkbox'] = ({ label, checked, indeterminate = false, onChange, className }) => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate; }, [indeterminate]);
  return <Input ref={ref} type="checkbox" className={'acme-dt-checkbox ' + (className ?? '')} checked={checked} aria-label={label} aria-checked={indeterminate ? 'mixed' : checked} onChange={event => onChange(event.currentTarget.checked)} />;
};
const parts: DataTableParts = { host: true, View, MeasureView, Text, Pressable, ScrollView, Link, Table, TableHeader, TableBody, TableRow, TableCell, TableHeaderCell, TableCaption, VisuallyHidden, Checkbox };
/** Browser-host platform entry for the same shared DataTable implementation. */
export function DataTable<T extends RowData>(props: DataTableProps<T>) { return <DataTableCore {...props} surface={props.surface ?? 'page'} parts={parts} />; }
