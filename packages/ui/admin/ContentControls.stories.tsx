import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { View, Paragraph } from '../html/elements.web';
import { Heading } from '../html/host.web';
import { DateRangePicker, TimezonePicker, SortableList, UploadManager, JsonEditor, DiffViewer, type SortableItem } from './content.web';
import { applyTransfer, type TransferRow } from './transfer-model';
import type { DateRange } from './content-model';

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
};
export const ContentOrder: Story = {
  render: function Render() {
    const [items,setItems] = useState<readonly SortableItem[]>([{id:'hero',label:'Hero'},{id:'features',label:'Features'},{id:'cta',label:'Call to action'}]);
    return <SortableList items={items} onChange={setItems}/>;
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
