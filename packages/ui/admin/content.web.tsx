'use client';
/** Reusable browser-admin compositions. Native UI remains in its platform modules. */
import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Fieldset, Input, Label, Legend, List, ListItem, Paragraph, Progress, Text, Textarea, View } from '../html/elements.web';
import { Button, Select } from '../html/host.web';
import { CalendarDatePicker } from '../CalendarDatePicker';
import { reorderEmailItems } from './reorder-model';
import { diffLines, jsonError, validTimezone, type DateRange } from './content-model';
import { rowsForTab, type TransferRow, type TrayTab } from './transfer-model';

export function DateRangePicker({ value, onChange, minimumDate, maximumDate, disabled }: {
  value: DateRange; onChange: (range: DateRange) => void; minimumDate?: string; maximumDate?: string; disabled?: boolean;
}) {
  return <Fieldset className="acme-admin acme-fieldset" disabled={disabled}>
    <Legend>Date range</Legend>
    <CalendarDatePicker label="Start date" value={value.start} minimumDate={minimumDate} maximumDate={value.end && maximumDate ? (value.end < maximumDate ? value.end : maximumDate) : value.end || maximumDate} onChange={(start) => onChange({ ...value, start })} />
    <CalendarDatePicker label="End date" value={value.end} minimumDate={value.start && minimumDate ? (value.start > minimumDate ? value.start : minimumDate) : value.start || minimumDate} maximumDate={maximumDate} onChange={(end) => onChange({ ...value, end })} />
  </Fieldset>;
}

export function TimezonePicker({ value, onChange, disabled, zones }: {
  value: string; onChange: (zone: string) => void; disabled?: boolean; zones?: readonly string[];
}) {
  const id = useId();
  const available = useMemo(() => {
    const supplied = zones ?? (typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['UTC', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Europe/London', 'Asia/Tokyo']);
    return Array.from(new Set(['UTC', ...supplied, ...(validTimezone(value) ? [value] : [])])).filter(validTimezone);
  }, [zones, value]);
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const matches = available.filter(zone => zone.toLowerCase().includes(search));
  // Keep the current selection valid when filtering, but do not count it as a search match.
  const options = available.includes(value) && !matches.includes(value) ? [value, ...matches] : matches;
  return <View className="acme-admin acme-stack">
    <Label htmlFor={id + '-search'}>Search time zones</Label>
    <Input id={id + '-search'} className="acme-control" value={query} disabled={disabled} onChange={e => setQuery(e.currentTarget.value)} />
    <Label htmlFor={id}>Time zone</Label>
    <View className="acme-stack">
      <TimezoneOptions id={id} value={value} disabled={disabled} options={options} onChange={onChange} />
      {matches.length === 0 && <Paragraph role="status">No matching time zones</Paragraph>}
    </View>
  </View>;
}

function TimezoneOptions({ id, value, disabled, options, onChange }: { id: string; value: string; disabled?: boolean; options: readonly string[]; onChange: (zone: string) => void }) {
  return <Select id={id} className="acme-control" value={value} disabled={disabled} options={[{ value: '', label: 'Select a time zone', disabled: true }, ...options.map(zone => ({ value: zone, label: zone.replaceAll('_', ' ') }))]} onValueChange={zone => { if (validTimezone(zone)) onChange(zone); }} />;
}

export type SortableItem = { id: string; label: string; content?: ReactNode };
export function SortableList({ items, onChange, disabled }: { items: readonly SortableItem[]; onChange: (items: readonly SortableItem[]) => void; disabled?: boolean }) {
  const source = useRef<{ id: string; order: string } | null>(null);
  const [message, setMessage] = useState('');
  const moves = useRef(0);
  const order = JSON.stringify(items.map(item => item.id));
  function move(id: string, index: number) {
    if (disabled) return;
    const next = reorderEmailItems(items, id, index);
    if (next !== items) {
      onChange(next);
      moves.current++;
      setMessage('Move ' + moves.current + ': ' + (items.find(item => item.id === id)?.label ?? id) + ' moved to position ' + (index + 1));
    }
  }
  return <View className="acme-admin acme-stack">
    <List className="acme-content-list" aria-label="Reorder items">
      {items.map((item, index) => <ListItem key={item.id} className="acme-row acme-content-row"
        onDragOver={event => { if (!disabled && source.current) event.preventDefault(); }}
        onDrop={event => { event.preventDefault(); const drag = source.current; source.current = null; if (drag?.order === order) move(drag.id, index); }}>
        <Text draggable={!disabled} onDragStart={event => { if (disabled) return; source.current = { id: item.id, order }; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', item.id); }} onDragEnd={() => { source.current = null; }} className="acme-drag-handle">↕ {item.label}</Text>
        {item.content}
        <Button type="button" aria-label={'Move ' + item.label + ' up'} disabled={disabled || index === 0} onPress={() => move(item.id, index - 1)} className="acme-action">↑</Button>
        <Button type="button" aria-label={'Move ' + item.label + ' down'} disabled={disabled || index === items.length - 1} onPress={() => move(item.id, index + 1)} className="acme-action">↓</Button>
      </ListItem>)}
    </List>
    <Text role="status" aria-live="polite">{message}</Text>
  </View>;
}

/** Transport and persistence are injected by the app; selecting files does not imply upload completion. */
export function UploadManager({ rows, onFiles, onRetry, onRemove, disabled, accept }: {
  rows: readonly TransferRow[]; onFiles: (files: File[]) => void; onRetry?: (id: string) => void; onRemove?: (id: string) => void; disabled?: boolean; accept?: string;
}) {
  const id = useId();
  const [tab, setTab] = useState<TrayTab>('all');
  const shown = rowsForTab(rows, tab);
  return <View className="acme-admin acme-stack">
    <View className="acme-panel" onDragOver={e => { if (!disabled) e.preventDefault(); }} onDrop={e => { e.preventDefault(); if (!disabled) onFiles(Array.from(e.dataTransfer.files)); }}>
      <Label htmlFor={id}>Choose files or drop them here</Label>
      <Input id={id} type="file" multiple accept={accept} disabled={disabled} onChange={e => { const files = Array.from(e.currentTarget.files ?? []); if (files.length) onFiles(files); e.currentTarget.value = ''; }} />
    </View>
    <View className="acme-row" role="group" aria-label="Transfer filter">
      {(['all', 'active', 'completed', 'failed'] as const).map(key => <Button key={key} type="button" className="acme-action" disabled={tab === key} onPress={() => setTab(key)}>{key}</Button>)}
    </View>
    <List className="acme-content-list">
      {shown.map(row => <ListItem key={row.id} className="acme-content-row acme-stack">
        <Text>{row.name} — {row.status}</Text>
        {row.status === 'uploading' && (row.bytesTotal && row.bytesTotal > 0 ? <Progress aria-label={row.name + ' upload progress'} max={row.bytesTotal} value={Math.min(row.bytesTotal, Math.max(0,row.bytesSent))} /> : <Progress aria-label={row.name + ' upload progress'} />)}
        {row.error && <Paragraph className="acme-warning" role="alert">{row.error}</Paragraph>}
        <View className="acme-row">
          {row.status === 'failed' && onRetry && <Button type="button" disabled={disabled} className="acme-action" onPress={() => onRetry(row.id)}>Retry</Button>}
          {onRemove && <Button type="button" disabled={disabled} className="acme-action" onPress={() => onRemove(row.id)}>{row.status === 'uploading' ? 'Cancel' : 'Remove'}</Button>}
        </View>
      </ListItem>)}
    </List>
    {shown.length === 0 && <Paragraph role="status">No transfers in this view.</Paragraph>}
  </View>;
}

export function JsonEditor({ value, onChange, label = 'JSON', readOnly }: { value: string; onChange: (value: string) => void; label?: string; readOnly?: boolean }) {
  const id = useId(), error = jsonError(value);
  return <View className="acme-admin acme-stack">
    <Label htmlFor={id}>{label}</Label>
    <Textarea id={id} className="acme-control acme-code" value={value} readOnly={readOnly} spellCheck={false} aria-invalid={Boolean(error)} aria-describedby={id + '-status'} onChange={e => onChange(e.currentTarget.value)} />
    <Text id={id + '-status'} role="status">{error ?? 'Valid JSON'}</Text>
    <Button type="button" className="acme-action" disabled={Boolean(error) || readOnly} onPress={() => onChange(JSON.stringify(JSON.parse(value), null, 2))}>Format JSON</Button>
  </View>;
}

export function DiffViewer({ before, after }: { before: string; after: string }) {
  const lines = useMemo(() => { try { return diffLines(before, after); } catch { return null; } }, [before, after]);
  if (!lines) return <Paragraph role="status">Documents are too large for inline comparison.</Paragraph>;
  return <View className="acme-admin acme-panel">
    <Paragraph>Line comparison: + added, − removed</Paragraph>
    <List className="acme-content-list acme-diff" aria-label="Document changes">
      {lines.map((line, i) => <ListItem key={i} className={'acme-diff-' + line.kind}><Text>{line.kind === 'add' ? '+ ' : line.kind === 'remove' ? '− ' : '  '}{line.text || ' '}</Text></ListItem>)}
    </List>
  </View>;
}
export type { DateRange, TransferRow, TrayTab };
