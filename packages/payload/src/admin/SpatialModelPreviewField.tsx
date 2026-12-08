'use client';
import { useConfig, useDocumentInfo, useField } from '@payloadcms/ui';
import { useCallback, useEffect } from 'react';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { Paragraph, Section } from '@acme/ui/html/host';
import { ModelPreview } from '@acme/spatial/model-preview';
import { SpatialModelUploadManager } from './SpatialModelUploadManager.tsx';

export function SpatialModelPreviewField() {
  const { id } = useDocumentInfo();
  const { config } = useConfig();
  const { setValue: setApproval } = useField<string>({ path: 'status' });
  const { value: url } = useField<string>({ path: 'bunnyUrl' });
  const { value: title } = useField<string>({ path: 'title' });
  const store = useInstanceStore(() => ({ preview: '', revision: 0, savedUrl: '', notice: '' }));
  const { preview, revision, savedUrl, notice } = useStore(store);
  const onPreview = useCallback((preview: string) => store.setState({ preview }), [store]);
  useEffect(() => {
    if (!revision || !id) return;
    const controller = new AbortController();
    void fetch(config.routes.api + '/spatial-models/' + encodeURIComponent(String(id)) + '?depth=0', {
      credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
    }).then(async result => {
      if (!result.ok) throw Error();
      const doc = await result.json();
      if (!controller.signal.aborted) store.setState({ savedUrl: doc.bunnyUrl || '', notice: 'Replacement saved for review.' });
    }).catch(() => { if (!controller.signal.aborted) store.setState({ notice: 'Replacement saved. Reload to view the updated file.' }); });
    return () => controller.abort();
  }, [config.routes.api, id, revision, store]);
  const source = preview || savedUrl || url;
  return <Section aria-label="Model preview and replacement">
    {source && <ModelPreview url={source} label={title || '3D model'} />}
    {notice && <Paragraph role="status">{notice}</Paragraph>}
    {id != null && <SpatialModelUploadManager target={{ modelId: id, title: title || '3D model', onPreview, onSaved: () => {
      setApproval('in-review');
      store.setState(s => ({ revision: s.revision + 1 }));
    } }} />}
  </Section>;
}
