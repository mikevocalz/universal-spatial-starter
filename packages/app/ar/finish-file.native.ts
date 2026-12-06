import { File, Paths } from 'expo-file-system';

export function finishFile(bytes: ArrayBuffer) {
  const file = new File(Paths.cache, `atelier-finish-${Date.now()}-${Math.random().toString(36).slice(2)}.glb`);
  file.create();
  try {
    file.write(new Uint8Array(bytes));
  } catch (error) {
    file.delete();
    throw error;
  }
  return { url: file.uri, release: () => { if (file.exists) file.delete(); } };
}
