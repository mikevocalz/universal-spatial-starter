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
  browserModelTransport, modelBytesAcknowledged, modelUploadUrl, uploadResumableModel,
  type ModelUploadCheckpoint,
} from '../models/resumableModelUpload.ts';

import { browserModelCheckpointStore } from '../models/modelUploadCheckpointStore.ts';

import { checkGlbHeader, checkModelFile, MODEL_FILE_MESSAGES } from '../models/modelFile.ts';

const errorMessage = (cause: unknown) => cause instanceof Error ? cause.message : 'Upload interrupted. Retry to continue.';

type ProductTarget = {
  productId?: string | number; modelId?: string | number; title: string;
  onSaved: (id: string | number) => void; onPreview: (url: string) => void;
};

export function SpatialModelUploadManager({ target }: { target?: ProductTarget } = {}) {
  const { user } = useAuth();
  const { config } = useConfig();
  const userId = readUserId(user);
  const api = config.routes.api;
  if (userId === undefined || !userHasRole(user, MODEL_EDITORS) || !/^\/(?!\/)[a-z0-9/_-]+$/i.test(api)) return null;
  const scope = 'atelier:spatial-model-upload:v1:' + encodeURIComponent(api + ':' + userId) + (target ? ':product:' + encodeURIComponent(String(target.productId ?? 'library')) + ':model:' + encodeURIComponent(String(target.modelId ?? 'new')) : '');
  return <ScopedManager key={scope} scope={scope} api={api} admin={config.routes.admin} target={target} />;
}

function ScopedManager({ scope, api, admin, target }: { scope: string; api: string; admin: string; target?: ProductTarget }) {
  const store = useInstanceStore<{
    ready: boolean; durable: boolean; removing: boolean; title: string; notice: string;
    pending?: File; checkpoint?: ModelUploadCheckpoint; rows: TransferRow[]; savedId?: string | number;
  }>(() => ({ ready: false, durable: false, removing: false, title: '', notice: '', rows: [] }));
  const { ready, durable, removing, title, notice, pending, checkpoint, rows, savedId } = useStore(store);
  const job = useRef<AbortController>(null);
  const source = useRef<File>(null);
  const checkpoints = useRef<ReturnType<typeof browserModelCheckpointStore>>(null);

  useEffect(() => {
    try {
      const persistence = browserModelCheckpointStore(scope);
      checkpoints.current = persistence;
      const restore = () => {
        if (job.current) return;
        const { checkpoint: saved, expired } = persistence.read();
        const removedElsewhere = !saved && !expired && Boolean(store.getState().checkpoint);
        if (removedElsewhere) source.current = null;
        store.setState({
          ready: true, durable: persistence.durable, checkpoint: saved,
          ...(saved ? { title: saved.title } : {}),
          ...(removedElsewhere ? { pending: undefined, rows: [] } : {}),
          notice: removedElsewhere ? 'Another tab finished or removed this transfer. Check the 3D Models list.' : saved?.finishing || expired === 'save'
            ? 'The last save may have succeeded. Check the 3D Models list before uploading again.'
            : saved ? 'Choose the same GLB to resume from the last uploaded part.'
              : expired ? 'This transfer expired. Choose the file again to start a new upload.' : '',
        });
      };
      restore();
      const sync = (event: StorageEvent) => {
        if (!persistence.durable || (event.key !== scope && event.key !== null)) return;
        try { restore(); }
        catch { store.setState({ ready: false, notice: 'Browser storage is unavailable. Reopen the page before resuming.' }); }
      };
      window.addEventListener('storage', sync);
      return () => {
        window.removeEventListener('storage', sync);
        job.current?.abort();
        checkpoints.current = null;
      };
    } catch {
      checkpoints.current = null;
      store.setState({ notice: 'Browser storage is unavailable. Enable it before starting a resumable upload.' });
    }
  }, [scope, store]);

  const preview = target?.onPreview;
  useEffect(() => {
    if (!pending || !preview) return;
    const url = URL.createObjectURL(pending);
    preview(url);
    return () => { preview(''); URL.revokeObjectURL(url); };
  }, [pending, preview]);

  async function choose(file: File) {
    if (!target) return run(file);
    const fileCheck = checkModelFile(file);
    const check = fileCheck.ok ? checkGlbHeader(new Uint8Array(await file.slice(0, 12).arrayBuffer()), file.size) : fileCheck;
    if (!check.ok) { store.setState({ notice: MODEL_FILE_MESSAGES[check.problem] }); return; }
    store.setState({ pending: file, notice: 'Previewing the selected file. Save it to upload to Bunny.' });
  }

  function persist(value?: ModelUploadCheckpoint) {
    checkpoints.current?.write(value);
    store.setState({ checkpoint: value });
  }

  async function run(file: File) {
    const persistence = checkpoints.current;
    if (!ready || !persistence || job.current || checkpoint?.finishing) return;
    const controller = new AbortController();
    job.current = controller;
    try {
      const ran = await persistence.exclusively(async ({ checkpoint: original, expired }) => {
        if (controller.signal.aborted) return;
        store.setState({ checkpoint: original });
        if (checkpoint && !expired && original?.token !== checkpoint.token) {
          source.current = null;
          store.setState({ pending: undefined, rows: [], notice: 'This transfer changed in another tab. Check the 3D Models list before uploading again.' });
          return;
        }
        if (original?.finishing || expired === 'save') {
          store.setState({ notice: 'The last save may have succeeded. Check the 3D Models list before uploading again.' });
          return;
        }
        await transfer(file, controller, original);
      });
      if (!ran && !controller.signal.aborted) store.setState({ notice: 'This transfer is open in another tab. Retry after it finishes.' });
    } catch (error) {
      if (!controller.signal.aborted) store.setState({ notice: errorMessage(error) });
    } finally {
      if (job.current === controller) job.current = null;
    }
  }

  async function transfer(file: File, controller: AbortController, previous?: ModelUploadCheckpoint) {
    const targetTitle = previous?.title ?? (target?.title || title.trim() || file.name.slice(0, -4));
    source.current = file;
    const row = { id: 'model', name: file.name, mimeType: file.type, bytesTotal: file.size, error: null };
    let bytesSent = previous ? modelBytesAcknowledged(previous) : 0;
    store.setState({ title: targetTitle, notice: '', savedId: undefined, rows: [{ ...row, status: 'uploading', bytesSent }] });
    try {
      const doc = await uploadResumableModel({
        file, title: targetTitle, replaceId: target?.modelId, productId: target?.productId, previous, transport: browserModelTransport(api, controller.signal), signal: controller.signal,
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
      target?.onSaved(doc.id);
      store.setState({ title: '', pending: undefined, notice: '', savedId: doc.id, rows: [{ ...row, status: 'done', bytesSent: file.size }] });
    } catch (error) {
      if (!controller.signal.aborted) store.setState({ rows: [{ ...row, status: 'failed', bytesSent, error: errorMessage(error) }] });
    }
  }

  async function remove() {
    const persistence = checkpoints.current;
    if (!persistence || job.current) return;
    const controller = new AbortController();
    job.current = controller;
    store.setState({ removing: true });
    try {
      const ran = await persistence.exclusively(async ({ checkpoint: original }) => {
        if (controller.signal.aborted) return;
        // This tab may have stale UI. Only forget an uncertain save if the
        // button the user pressed already warned about it.
        if (original?.finishing && !checkpoint?.finishing) {
          store.setState({ checkpoint: original, notice: 'The last save may have succeeded. Check the 3D Models list first.' });
          return;
        }
        if (original && !original.finishing) {
          const result = await browserModelTransport(api, controller.signal).request(modelUploadUrl(original), 'DELETE');
          if (!result.ok && result.status !== 404) throw Error('Could not remove the staged parts. Try again.');
        }
        if (controller.signal.aborted) return;
        persist();
        store.setState({ rows: [], pending: undefined, title: '', notice: '', savedId: undefined });
        source.current = null;
      });
      if (!ran && !controller.signal.aborted) store.setState({ notice: 'This transfer is open in another tab. Retry after it finishes.' });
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
    <Heading level={3}>{target?.modelId !== undefined ? 'Replace this model' : 'Upload a 3D model'}</Heading>
    <Paragraph>{target ? 'Choose a GLB up to 25 MB. Preview it before saving.' : durable ? 'Choose one GLB up to 25 MB. Interrupted transfers can resume in this browser for up to an hour.' : 'Choose one GLB up to 25 MB. Interrupted transfers can resume in this tab.'}</Paragraph>
    {notice && <Paragraph role="status">{notice}</Paragraph>}
    {savedId !== undefined && <Link href={admin + '/collections/spatial-models/' + encodeURIComponent(String(savedId))}>Open model in review</Link>}
    {!target && !checkpoint?.finishing && <TextField label="Model title (optional)" value={title} maxLength={120} onChangeText={title => store.setState({ title })} disabled={active || Boolean(checkpoint)} />}
    <UploadManager dropLabel={target?.modelId == null ? 'Drop a GLB file here' : 'Drop a GLB here to replace this model'} fileLabel="Choose GLB file" rows={rows} multiple={false} accept=".glb,model/gltf-binary" disabled={!ready || active || checkpoint?.finishing}
      onFiles={files => {
        if (files.length !== 1) { store.setState({ notice: 'Choose one model at a time.' }); return; }
        void choose(files[0]!).catch(error => store.setState({ notice: errorMessage(error) }));
      }} onRetry={checkpoint?.finishing ? undefined : () => { if (source.current) void run(source.current); }} />
    {pending && !active && !checkpoint?.finishing && <>
      <Button type="button" onPress={() => void run(pending)}>{target?.modelId == null ? 'Save model' : 'Save replacement'}</Button>
      <Button type="button" onPress={() => void remove()}>Discard selection</Button>
    </>}
    {(checkpoint || rows.some(row => row.status === 'failed')) && (!active || removing) &&
      <Button disabled={removing} type="button" className="acme-action" onPress={() => void remove()}>
        {removing ? 'Removing transfer…' : checkpoint?.finishing ? 'Forget transfer after checking the collection' : 'Remove transfer'}
      </Button>}
  </Section>;
}
