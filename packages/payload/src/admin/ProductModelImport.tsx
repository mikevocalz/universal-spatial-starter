'use client';
import { useAuth, useConfig } from '@payloadcms/ui';
import { useEffect, useRef } from 'react';
import { Heading, Paragraph, Section } from '@acme/ui/html/host';
import { UploadManager, type TransferRow } from '@acme/ui/admin/upload-manager';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { CONTENT_EDITORS } from '../access/helpers.ts';
import { userHasRole } from '../access/roles.ts';
import { browserModelTransport, modelBytesAcknowledged, uploadResumableModel } from '../models/resumableModelUpload.ts';

export function ProductModelImport() {
  const { user } = useAuth();
  const { config } = useConfig();
  return userHasRole(user, CONTENT_EDITORS) ? <ImportTray api={config.routes.api} /> : null;
}

function ImportTray({ api }: { api: string }) {
  const store = useInstanceStore(() => ({ rows: [] as TransferRow[], busy: false }));
  const { rows, busy } = useStore(store);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function run(files: File[]) {
    if (active.current || !files.length) return;
    const controller = new AbortController();
    const signal = controller.signal;
    active.current = controller;
    const entries: TransferRow[] = files.map((file, i) => ({ id: String(i), name: file.name, mimeType: file.type,
      bytesTotal: file.size, bytesSent: 0, error: null, status: 'queued' }));
    const set = (i: number, patch: Partial<TransferRow>) => {
      entries[i] = { ...entries[i]!, ...patch };
      if (!signal.aborted) store.setState({ rows: [...entries] });
    };
    store.setState({ busy: true, rows: entries });
    try {
      for (const [i, file] of files.entries()) {
        if (signal.aborted) break;
        try {
          if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.glb$/.test(file.name)) throw Error('Use the product handle as the GLB filename.');
          const handle = file.name.slice(0,-4);
          const query = new URLSearchParams({ 'where[handle][equals]': handle, depth: '0', draft: 'true', limit: '2',
            'select[handle]':'true', 'select[title]':'true', 'select[spatialModel]':'true' });
          const reply = await fetch(api + '/products?' + query, { credentials: 'same-origin', cache: 'no-store', signal });
          if (!reply.ok) throw Error('Could not read the product.');
          const { docs } = await reply.json();
          if (docs?.length !== 1 || docs[0].handle !== handle) throw Error('No unique catalog product matches this filename.');
          const product = docs[0];
          if (product.spatialModel != null) { set(i, { status: 'done', name: file.name + ' (already attached)' }); continue; }
          set(i, { status: 'uploading' });
          await uploadResumableModel({ file, title: product.title, productId: product.id, signal,
            onCheckpoint: c => set(i, { bytesSent: modelBytesAcknowledged(c), status: c.finishing ? 'processing' : 'uploading' }),
            onCommitRejected: () => {},
            transport: browserModelTransport(api, signal),
          });
          set(i, { status: 'done', bytesSent: file.size });
        } catch (error) { set(i, { status: 'failed', error: error instanceof Error ? error.message : 'Upload failed.' }); }
      }
    } finally {
      active.current = null;
      if (!signal.aborted) store.setState({ busy: false });
    }
  }
  return <Section aria-label="Catalog model import" className="acme-admin acme-panel acme-stack">
    <Heading level={3}>Import product models</Heading>
    <Paragraph>Drop GLBs named for their product handles. Each model is saved to Bunny and attached to its product draft for review. Existing attachments are skipped.</Paragraph>
    <UploadManager accept=".glb,model/gltf-binary" disabled={busy} rows={rows} onFiles={files => void run(files)} />
  </Section>;
}
