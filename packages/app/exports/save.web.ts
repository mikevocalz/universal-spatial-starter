/** Web: the browser's download, from an object URL that is released once the click has fired. */
export async function saveExport(bytes: Uint8Array, fileName: string): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/png' }));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
    return true;
  } finally {
    // The download has its own copy once the click fired; a tick later is enough.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
