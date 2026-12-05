'use client';
import { useAuth, useConfig } from '@payloadcms/ui';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { useEffect, useRef } from 'react';
import { UploadManager, type TransferRow } from '@acme/ui/admin/upload-manager';
import { TextField } from '@acme/ui/admin/form-controls';
import { Button, Heading, Link, Paragraph, Section } from '@acme/ui/html/host';
import { MODEL_EDITORS } from '../access/helpers.ts';
import { readUserId, userHasRole } from '../access/roles.ts';
import {
  modelBytesAcknowledged, modelUploadUrl, readModelCheckpoint, uploadResumableModel,
  type ModelUploadCheckpoint, type ModelUploadTransport,
} from '../models/resumableModelUpload.ts';

const errorMessage = (cause: unknown) => cause instanceof Error ? cause.message : 'Upload interrupted. Retry to continue.';

export function SpatialModelUploadManager() {
  const { user } = useAuth();
  const { config } = useConfig();
  const userId = readUserId(user);
  const api = config.routes.api;
  if (userId === undefined || !userHasRole(user, MODEL_EDITORS) || !/^\/(?!\/)[a-z0-9/_-]+$/i.test(api)) return null;
  const scope = 'atelier:spatial-model-upload:v1:' + encodeURIComponent(api + ':' + userId);
  return <ScopedManager key={scope} scope={scope} api={api} admin={config.routes.admin} />;
}

function ScopedManager({ scope, api, admin }: { scope: string; api: string; admin: string }) {
  const store = useInstanceStore<{
    ready: boolean; removing: boolean; title: string; notice: string;
    checkpoint?: ModelUploadCheckpoint; rows: TransferRow[]; savedId?: string | number;
  }>(() => ({ ready: false, removing: false, title: '', notice: '', rows: [] }));
  const { ready, removing, title, notice, checkpoint, rows, savedId } = useStore(store);
  const job = useRef<AbortController>(null);
  const source = useRef<File>(null);

  useEffect(() => {
    try {
      const restored = readModelCheckpoint(sessionStorage.getItem(scope));
      store.setState(restored ? {
        ready: true, checkpoint: restored, title: restored.title,
        notice: restored.finishing
          ? 'The last save may have succeeded. Check the 3D Models list before forgetting this transfer.'
          : 'Choose the same GLB to resume from the last uploaded part.',
      } : { ready: true });
    } catch {
      store.setState({ notice: 'Browser session storage is unavailable. Enable it before starting a resumable upload.' });
    }
    return () => { job.current?.abort(); };
  }, [scope, store]);

  function persist(value?: ModelUploadCheckpoint) {
    if (value) sessionStorage.setItem(scope, JSON.stringify(value));
    else sessionStorage.removeItem(scope);
    store.setState({ checkpoint: value });
  }

  function transport(signal?: AbortSignal): ModelUploadTransport {
    return {
      request: (suffix, method, body) => fetch(api.replace(/\/$/, '') + '/spatial-models/uploads' + suffix, {
        method, credentials: 'same-origin', redirect: 'error', signal,
        headers: body === undefined ? undefined : { 'Content-Type': method === 'PUT' ? 'application/octet-stream' : 'application/json' },
        body: body === undefined ? undefined : method === 'PUT' ? body as Blob : JSON.stringify(body),
      }),
    };
  }

  async function run(file: File) {
    if (!ready || job.current || checkpoint?.finishing) return;
    const targetTitle = checkpoint?.title ?? (title.trim() || file.name.slice(0, -4));
    const controller = new AbortController();
    job.current = controller;
    source.current = file;
    const row = { id: 'model', name: file.name, mimeType: file.type, bytesTotal: file.size, error: null };
    let bytesSent = checkpoint ? modelBytesAcknowledged(checkpoint) : 0;
    store.setState({ title: targetTitle, notice: '', savedId: undefined, rows: [{ ...row, status: 'uploading', bytesSent }] });
    try {
      const doc = await uploadResumableModel({
        file, title: targetTitle, previous: checkpoint, transport: transport(controller.signal), signal: controller.signal,
        onCheckpoint: current => {
          persist(current);
          bytesSent = modelBytesAcknowledged(current);
          store.setState({ rows: [{ ...row, status: current.finishing ? 'processing' : 'uploading', bytesSent }] });
        },
        onCommitRejected: () => persist(),
      });
      if (controller.signal.aborted) return;
      persist();
      source.current = null;
      store.setState({ title: '', savedId: doc.id, rows: [{ ...row, status: 'done', bytesSent: file.size }] });
    } catch (error) {
      if (!controller.signal.aborted) store.setState({ rows: [{ ...row, status: 'failed', bytesSent, error: errorMessage(error) }] });
    } finally {
      if (job.current === controller) job.current = null;
    }
  }

  async function remove() {
    if (job.current) return;
    const controller = new AbortController();
    job.current = controller;
    store.setState({ removing: true });
    try {
      if (checkpoint && !checkpoint.finishing) {
        const result = await transport(controller.signal).request(modelUploadUrl(checkpoint), 'DELETE');
        if (!result.ok && result.status !== 404) throw Error('Could not remove the staged parts. Try again.');
      }
      if (controller.signal.aborted) return;
      persist();
      store.setState({ rows: [], title: '', notice: '', savedId: undefined });
      source.current = null;
    } catch (error) {
      if (!controller.signal.aborted) store.setState({ notice: errorMessage(error) });
    } finally {
      if (job.current === controller) {
        job.current = null;
        store.setState({ removing: false });
      }
    }
  }

  const active = removing || rows.some(row => row.status === 'uploading' || row.status === 'processing');
  return <Section className="acme-admin acme-panel acme-stack" aria-label="Resumable model upload">
    <Heading level={3}>Upload a 3D model</Heading>
    <Paragraph>Choose one GLB up to 25 MB. Interrupted transfers can resume in this tab. Reselect the original file to continue after a reload.</Paragraph>
    {notice && <Paragraph role="status">{notice}</Paragraph>}
    {savedId !== undefined && <Link href={admin + '/collections/spatial-models/' + encodeURIComponent(String(savedId))}>Open model in review</Link>}
    {!checkpoint?.finishing && <TextField label="Model title (optional)" value={title} maxLength={120} onChangeText={title => store.setState({ title })} disabled={active || Boolean(checkpoint)} />}
    <UploadManager rows={rows} multiple={false} accept=".glb,model/gltf-binary" disabled={!ready || active || checkpoint?.finishing}
      onFiles={files => {
        if (files.length !== 1) { store.setState({ notice: 'Choose one model at a time.' }); return; }
        void run(files[0]!);
      }} onRetry={checkpoint?.finishing ? undefined : () => { if (source.current) void run(source.current); }} />
    {(checkpoint || rows.some(row => row.status === 'failed')) && (!active || removing) &&
      <Button disabled={removing} type="button" className="acme-action" onPress={() => void remove()}>
        {removing ? 'Removing transfer…' : checkpoint?.finishing ? 'Forget transfer after checking the collection' : 'Remove transfer'}
      </Button>}
  </Section>;
}
