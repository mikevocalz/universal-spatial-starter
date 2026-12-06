'use client';
import { useId, useState } from 'react';
import { Input, Label, List, ListItem, Paragraph, Progress, Text, View } from '../html/elements.web';
import { Button } from '../html/host.web';
import { rowsForTab, type TransferRow, type TrayTab } from './transfer-model';

/** Transport and persistence are injected by the app; selecting files does not imply upload completion. */
export function UploadManager({ rows, onFiles, onRetry, onRemove, disabled, accept, multiple = true }: {
  rows: readonly TransferRow[]; onFiles: (files: File[]) => void; onRetry?: (id: string) => void; onRemove?: (id: string) => void; disabled?: boolean; accept?: string; multiple?: boolean;
}) {
  const id = useId();
  const [tab, setTab] = useState<TrayTab>('all');
  const shown = rowsForTab(rows, tab);
  return <View className="acme-admin acme-stack">
    <View className="acme-panel" onDragOver={e => { if (!disabled) e.preventDefault(); }} onDrop={e => { e.preventDefault(); if (!disabled) onFiles(Array.from(e.dataTransfer.files)); }}>
      <Label htmlFor={id}>Choose files or drop them here</Label>
      <Input id={id} type="file" multiple={multiple} accept={accept} disabled={disabled} onChange={e => { const files = Array.from(e.currentTarget.files ?? []); if (files.length) onFiles(files); e.currentTarget.value = ''; }} />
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

export type { TransferRow, TrayTab };
