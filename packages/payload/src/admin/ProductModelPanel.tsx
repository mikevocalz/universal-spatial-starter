'use client';
import { useAuth, useConfig, useDocumentInfo, useField } from '@payloadcms/ui';
import { useCallback, useEffect } from 'react';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { Paragraph, Section } from '@acme/ui/html/host';
import { ModelPreview } from '@acme/spatial/model-preview';
import { CONTENT_EDITORS } from '../access/helpers.ts';
import { userHasRole } from '../access/roles.ts';
import { SpatialModelUploadManager } from './SpatialModelUploadManager.tsx';

export function ProductModelPanel() {
  const { config } = useConfig();
  const { user } = useAuth();
  const { id } = useDocumentInfo();
  const { value, setValue } = useField<number | string | { id: number | string } | null>({ path: 'spatialModel' });
  const { value: title } = useField<string>({ path: 'title' });
  const modelId = typeof value === 'object' ? value?.id : value;
  const api = config.routes.api;
  const store = useInstanceStore(() => ({ revision: 0, url: '', notice: '', loaded: '' }));
  const { revision, url, notice, loaded } = useStore(store);
  const pending = useInstanceStore(() => ({ url: '' }));
  const previewUrl = useStore(pending, state => state.url);
  const onPreview = useCallback((url: string) => pending.setState({ url }), [pending]);
  const key = JSON.stringify([id, modelId, revision]);
  useEffect(() => {
    if (modelId == null) return;
    const abort = new AbortController();
    void (async () => {
      const response = await fetch(api + '/spatial-models/' + encodeURIComponent(String(modelId)) + '?depth=0', {
        credentials: 'same-origin', signal: abort.signal, cache: 'no-store',
      });
      if (!response.ok) throw Error();
      const model = await response.json();
      if (typeof model.bunnyUrl !== 'string' || !model.bunnyUrl.startsWith('https://')) throw Error();
      if (!abort.signal.aborted) store.setState({ loaded: key, url: model.bunnyUrl, notice: model.status === 'approved' ? 'Approved' : 'In review' });
    })().catch(() => {
      if (!abort.signal.aborted) store.setState({ loaded: key, url: '', notice: 'The saved model is unavailable. Check its Bunny upload.' });
    });
    return () => abort.abort();
  }, [api, key, modelId, store]);
  if (id == null) return null;
  return <Section aria-label="Product model">
    <Paragraph role="status">{modelId == null ? 'No model attached.' : loaded === key ? notice : 'Loading model details…'}</Paragraph>
    {(previewUrl || (loaded === key && url)) && <ModelPreview url={previewUrl || url} label={title || 'Product model'} />}
    {(modelId != null || userHasRole(user, CONTENT_EDITORS)) && <SpatialModelUploadManager target={{
      productId: id, modelId: modelId ?? undefined, title: title || 'Product model',
      onPreview,
      onSaved: saved => {
        if (modelId == null) setValue(saved);
        store.setState(state => ({ revision: state.revision + 1 }));
      },
    }} />}
  </Section>;
}
