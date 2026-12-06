'use client';
import { useField } from '@payloadcms/ui';
import { ModelPreview } from '@acme/spatial/model-preview';

export function SpatialModelPreviewField() {
  const { value: url } = useField<string>({ path: 'bunnyUrl' });
  const { value: title } = useField<string>({ path: 'title' });
  return url ? <ModelPreview url={url} label={title || '3D model'} /> : null;
}
