'use client';
import { useId } from 'react';
import { Input, Label, List, ListItem, Paragraph, Progress, Text, View } from '../html/elements.web';
import { useInstanceStore, useStore } from '../use-instance-store';
import { Button } from '../html/host.web';
import { rowsForTab, type TransferRow, type TrayTab } from './transfer-model';

/** Transport and persistence are injected by the app; selecting files does not imply upload completion. */
export function UploadManager({ rows, onFiles, onRetry, onRemove, disabled, accept, multiple = true, dropLabel, fileLabel }: {
  rows: readonly TransferRow[]; onFiles: (files: File[]) => void; onRetry?: (id: string) => void; onRemove?: (id: string) => void; disabled?: boolean; accept?: string; multiple?: boolean; dropLabel?: string; fileLabel?: string;
}) {
  const id = useId();
  const store = useInstanceStore(() => ({ tab: 'all' as TrayTab, dragDepth: 0 }));
  const { tab, dragDepth } = useStore(store);
  const shown = rowsForTab(rows, tab);
  return <View className="acme-admin acme-stack">
    <View className="acme-file-drop" data-active={!disabled && dragDepth > 0 ? 'true' : undefined} aria-disabled={disabled}
      onDragEnter={e => { e.preventDefault(); if (!disabled && e.dataTransfer.types.includes('Files')) store.setState(s => ({ dragDepth: s.dragDepth + 1 })); }}
      onDragLeave={() => store.setState(s => ({ dragDepth: Math.max(0, s.dragDepth - 1) }))}
      onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = disabled ? 'none' : 'copy'; }}
      onDrop={e => { e.preventDefault(); store.setState({ dragDepth: 0 }); if (!disabled && e.dataTransfer.files.length) onFiles(Array.from(e.dataTransfer.files)); }}>
      <Text className="acme-drop-title">{dropLabel ?? 'Drop files here'}</Text>
      <Label className="acme-drop-picker" htmlFor={id}>{fileLabel ?? 'Choose files'}
        <Input id={id} type="file" multiple={multiple} accept={accept} disabled={disabled} onChange={e => { const files = Array.from(e.currentTarget.files ?? []); if (files.length) onFiles(files); e.currentTarget.value = ''; }} />
      </Label>
    </View>
    {rows.length > 0 && <View className="acme-row" role="group" aria-label="Transfer filter">
      {(['all', 'active', 'completed', 'failed'] as const).map(key => <Button key={key} type="button" className="acme-action" disabled={tab === key} onPress={() => store.setState({ tab: key })}>{key}</Button>)}
    </View>}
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
