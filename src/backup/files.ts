import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { MAX_BACKUP_BYTES, BackupError } from './format';

/**
 * Platform file plumbing for backups. No network is involved: files are written to the app's own storage,
 * handed to the system share sheet / "save as" (native) or downloaded by the browser (web), and read back
 * through the system document picker.
 */

const SAFETY_DIR = 'backups';
const SAFETY_PREFIX = 'before-restore-';
const SAFETY_KEEP = 3;

export type SaveResult = { kind: 'shared' | 'downloaded'; fileName: string } | { kind: 'unavailable'; fileName: string; path: string };

/** Writes the backup to a temporary file and opens the system share sheet so the user can save it (Files, Drive, email, AirDrop...). */
export async function saveBackupFile(text: string, fileName: string): Promise<SaveResult> {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return { kind: 'downloaded', fileName };
  }
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(text);
  if (!(await Sharing.isAvailableAsync())) return { kind: 'unavailable', fileName, path: file.uri };
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save Deadline Buddy backup' });
  return { kind: 'shared', fileName };
}

export type PickedBackup = { name: string; text: string };

/** Lets the user choose a backup file. Resolves null if they cancel. Throws BackupError('too_large') for oversized files. */
export async function pickBackupFile(): Promise<PickedBackup | null> {
  // "*/*": some Android file providers label .json as octet-stream; the content is validated anyway.
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  if (asset.size != null && asset.size > MAX_BACKUP_BYTES) {
    throw new BackupError('too_large', `"${asset.name}" is larger than ${Math.round(MAX_BACKUP_BYTES / 1024 / 1024)} MB, so it is not a Deadline Buddy backup.`);
  }
  const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
  return { name: asset.name, text };
}

// ----------------------------------------------------------------------------- safety copy before a restore

function safetyDir(): Directory {
  const dir = new Directory(Paths.document, SAFETY_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

/** Keeps a private copy of the data that a restore is about to replace, so a restore can be undone. Native only. */
export function writeSafetyCopy(text: string, now = Date.now()): string | null {
  if (Platform.OS === 'web') return null;
  const dir = safetyDir();
  const file = new File(dir, `${SAFETY_PREFIX}${now}.json`);
  file.create({ overwrite: true });
  file.write(text);
  const copies = listSafetyCopies(dir);
  for (const old of copies.slice(SAFETY_KEEP)) {
    try {
      old.delete();
    } catch {
      /* best effort */
    }
  }
  return file.uri;
}

function listSafetyCopies(dir: Directory = safetyDir()): File[] {
  return dir
    .list()
    .filter((f): f is File => f instanceof File && f.name.startsWith(SAFETY_PREFIX))
    .sort((a, b) => b.name.localeCompare(a.name, 'en', { numeric: true }));
}

/** The newest safety copy, or null. */
export async function readLatestSafetyCopy(): Promise<{ text: string; at: number; uri: string } | null> {
  if (Platform.OS === 'web') return null;
  const latest = listSafetyCopies()[0];
  if (!latest) return null;
  const at = Number(latest.name.slice(SAFETY_PREFIX.length).replace(/\.json$/, ''));
  return { text: await latest.text(), at: Number.isFinite(at) ? at : 0, uri: latest.uri };
}

export function deleteSafetyCopy(uri: string): void {
  try {
    new File(uri).delete();
  } catch {
    /* already gone */
  }
}
