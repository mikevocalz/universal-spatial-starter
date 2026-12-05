'use client';
import { useAuth, useConfig } from '@payloadcms/ui';
import { useEffect, useRef, useState } from 'react';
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
  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState('');
  const [notice, setNotice] = useState('');
  const [checkpoint, setCheckpoint] = useState<ModelUploadCheckpoint>();
  const [rows, setRows] = useState<TransferRow[]>([]);
  const [savedId, setSavedId] = useState<string | number>();
  const job = useRef<AbortController>(null);
  const source = useRef<File>(null);

  useEffect(() => {
    try {
      const restored = readModelCheckpoint(sessionStorage.getItem(scope));
      if (restored) {
        setCheckpoint(restored);
        setTitle(restored.title);
        setNotice(restored.finishing
          ? 'The last save may have succeeded. Check the 3D Models list before forgetting this transfer.'
          : 'Choose the same GLB to resume from the last uploaded part.');
      }
      setReady(true);
    } catch {
      setNotice('Browser session storage is unavailable. Enable it before starting a resumable upload.');
    }
    return () => { job.current?.abort(); };
  }, [scope]);

  function persist(value?: ModelUploadCheckpoint) {
    if (value) sessionStorage.setItem(scope, JSON.stringify(value));
    else sessionStorage.removeItem(scope);
    setCheckpoint(value);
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
    setTitle(targetTitle);
    setNotice('');
    setSavedId(undefined);
    const row = { id: 'model', name: file.name, mimeType: file.type, bytesTotal: file.size, error: null };
    let bytesSent = checkpoint ? modelBytesAcknowledged(checkpoint) : 0;
    setRows([{ ...row, status: 'uploading', bytesSent }]);
    try {
      const doc = await uploadResumableModel({
        file, title: targetTitle, previous: checkpoint, transport: transport(controller.signal), signal: controller.signal,
        onCheckpoint: current => {
          persist(current);
          bytesSent = modelBytesAcknowledged(current);
          setRows([{ ...row, status: current.finishing ? 'processing' : 'uploading', bytesSent }]);
        },
        onCommitRejected: () => persist(),
      });
      if (controller.signal.aborted) return;
      persist();
      setTitle('');
      source.current = null;
      setSavedId(doc.id);
      setRows([{ ...row, status: 'done', bytesSent: file.size }]);
    } catch (error) {
      if (!controller.signal.aborted) setRows([{ ...row, status: 'failed', bytesSent, error: errorMessage(error) }]);
    } finally {
      if (job.current === controller) job.current = null;
    }
  }

  async function remove() {
    if (job.current) return;
    const controller = new AbortController();
    job.current = controller;
    try {
      if (checkpoint && !checkpoint.finishing) {
        const result = await transport(controller.signal).request(modelUploadUrl(checkpoint), 'DELETE');
        if (!result.ok && result.status !== 404) throw Error('Could not remove the staged parts. Try again.');
      }
      if (controller.signal.aborted) return;
      persist();
      setRows([]);
      setTitle('');
      setNotice('');
      setSavedId(undefined);
      source.current = null;
    } catch (error) {
      if (!controller.signal.aborted) setNotice(errorMessage(error));
    } finally {
      if (job.current === controller) job.current = null;
    }
  }

  const active = rows.some(row => row.status === 'uploading' || row.status === 'processing');
  return <Section className="acme-admin acme-panel acme-stack" aria-label="Resumable model upload">
    <Heading level={3}>Upload a 3D model</Heading>
    <Paragraph>Choose one GLB up to 25 MB. Interrupted transfers can resume in this tab. Reselect the original file to continue after a reload.</Paragraph>
    {notice && <Paragraph role="status">{notice}</Paragraph>}
    {savedId !== undefined && <Link href={admin + '/collections/spatial-models/' + encodeURIComponent(String(savedId))}>Open model in review</Link>}
    {!checkpoint?.finishing && <TextField label="Model title (optional)" value={title} maxLength={120} onChangeText={setTitle} disabled={active || Boolean(checkpoint)} />}
    <UploadManager rows={rows} multiple={false} accept=".glb,model/gltf-binary" disabled={!ready || active || checkpoint?.finishing}
      onFiles={files => {
        if (files.length !== 1) { setNotice('Choose one model at a time.'); return; }
        void run(files[0]!);
      }} onRetry={checkpoint?.finishing ? undefined : () => { if (source.current) void run(source.current); }} />
    {(checkpoint || rows.some(row => row.status === 'failed')) && !active &&
      <Button type="button" className="acme-action" onPress={() => void remove()}>
        {checkpoint?.finishing ? 'Forget transfer after checking the collection' : 'Remove transfer'}
      </Button>}
  </Section>;
}
