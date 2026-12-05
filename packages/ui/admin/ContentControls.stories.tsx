import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { View, Paragraph } from '../html/elements.web';
import { Heading } from '../html/host.web';
import { DateRangePicker, TimezonePicker, SortableList, JsonEditor, DiffViewer, type SortableItem } from './content.web';
import { UploadManager } from './UploadManager.web';
import { applyTransfer, type TransferRow } from './transfer-model';
import type { DateRange } from './content-model';
import { check, until } from '../story-assert';

const meta = { title: 'Admin/Content controls' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Scheduling: Story = {
  render: function Render() {
    const [range,setRange] = useState<DateRange>({start:'2026-12-01',end:'2026-12-07'});
    const [zone,setZone] = useState('America/New_York');
    return <View className="acme-admin acme-panel">
      <DateRangePicker value={range} onChange={setRange} minimumDate="2026-12-01" maximumDate="2027-01-31" />
      <TimezonePicker value={zone} onChange={setZone} />
      <Paragraph>{range.start} – {range.end} · {zone}</Paragraph>
    </View>;
  },
  play: async ({ canvasElement }) => {
    const search = canvasElement.querySelector<HTMLInputElement>('input:not([type="date"])');
    const select = canvasElement.querySelector<HTMLSelectElement>('select');
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    check(search && select && setValue, 'time-zone search and picker render');
    setValue.call(search, 'no-such-time-zone');
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await until(() => canvasElement.textContent?.includes('No matching time zones') === true, 'unmatched search is announced');
    check(select.value === 'America/New_York', 'the selected zone is preserved');
    setValue.call(search, 'London');
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await until(() => [...select.options].some(option => option.value === 'Europe/London'), 'matching zone is available');
    select.value = 'Europe/London';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await until(() => canvasElement.querySelector('p:last-child')?.textContent?.includes('Europe/London') === true, 'the chosen zone updates the range preview');
  },
};
export const ContentOrder: Story = {
  render: function Render() {
    const [items,setItems] = useState<readonly SortableItem[]>([{id:'hero',label:'Hero'},{id:'features',label:'Features'},{id:'cta',label:'Call to action'}]);
    return <SortableList items={items} onChange={setItems}/>;
  },
  play: async ({ canvasElement }) => {
    const move = canvasElement.querySelector<HTMLButtonElement>('button[aria-label="Move Features up"]');
    check(move && !move.disabled, 'accessible move action is enabled');
    move.click();
    await until(() => canvasElement.querySelector('li:first-child')?.textContent?.includes('Features') === true, 'reordered item moves to the first position');
    check(move.disabled, 'move up is disabled at the first position');
    check(canvasElement.querySelector('[role="status"]')?.textContent?.includes('Features moved to position 1'), 'new item position is announced');
  },
};
export const MediaTransfers: Story = {
  render: function Render() {
    const [rows,setRows] = useState<TransferRow[]>([]);
    return <UploadManager rows={rows} onFiles={files => setRows(previous => files.reduce((next,file) => applyTransfer(next,{type:'queued',id:crypto.randomUUID(),name:file.name,mimeType:file.type,bytesTotal:file.size}),previous))}
      onRemove={id=>setRows(previous=>applyTransfer(previous,{type:'removed',id}))} />;
  },
};
export const JsonAndComparison: Story = {
  render: function Render() {
    const initial = '{\n  "title": "Home"\n}';
    const [value,setValue] = useState(initial);
    return <View className="acme-admin acme-panel"><Heading>Metadata</Heading><JsonEditor value={value} onChange={setValue}/><DiffViewer before={initial} after={value}/></View>;
  },
};
