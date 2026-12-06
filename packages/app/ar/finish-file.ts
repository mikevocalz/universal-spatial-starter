export function finishFile(bytes: ArrayBuffer) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }));
  return { url, release: () => URL.revokeObjectURL(url) };
}
