import { Platform, Share } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Native: Android asks where to keep the file (the Storage Access Framework
 * folder picker, `Directory.pickDirectoryAsync`); iOS writes it to the cache
 * and opens the share sheet, whose "Save Image" puts it in Photos and "Save
 * to Files" anywhere else. Answers false when the customer cancels.
 */
export async function saveExport(bytes: Uint8Array, fileName: string): Promise<boolean> {
  if (Platform.OS === 'android') {
    let folder: Directory;
    try {
      folder = await Directory.pickDirectoryAsync();
    } catch (error) {
      // Closing the picker rejects with a cancel; anything else is a real failure.
      if (error instanceof Error && /cancel/i.test(error.message)) return false;
      throw error;
    }
    const file = folder.createFile(fileName.replace(/\.png$/, ''), 'image/png');
    await file.write(bytes);
    return true;
  }
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  try {
    await file.write(bytes);
    const result = await Share.share({ url: file.uri });
    return result.action === Share.sharedAction;
  } finally {
    // The share sheet has copied what it keeps; the cache copy goes.
    if (file.exists) file.delete();
  }
}
