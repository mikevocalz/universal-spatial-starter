// Ported from mikevocalz/moyolearn @ 840e4af319332263896677f1e74838b6b9f5e98d; keep framework-free.
export type TransferStatus = 'queued' | 'uploading' | 'processing' | 'done' | 'failed';

export interface TransferRow {
  id: string;
  name: string;
  mimeType: string;
  status: TransferStatus;
  bytesSent: number;
  /** Null while the total is unknown — an indeterminate bar. */
  bytesTotal: number | null;
  error: string | null;
}

export type TransferEvent =
  | { type: 'queued'; id: string; name: string; mimeType: string; bytesTotal: number | null }
  | { type: 'begin'; id: string }
  | { type: 'progress'; id: string; bytesSent: number; bytesTotal: number }
  | { type: 'processing'; id: string }
  | { type: 'done'; id: string }
  | { type: 'failed'; id: string; error: string }
  | { type: 'retried'; id: string }
  | { type: 'removed'; id: string }
  | { type: 'cleared' };

/** Statuses a transfer can still leave on its own. Terminal ones need an event with intent. */
const ACTIVE: readonly TransferStatus[] = ['queued', 'uploading', 'processing'];

/**
 * The reducer the tray store applies. Events for unknown ids are no-ops rather
 * than errors: a background drain can finish minutes after the user cleared the
 * tray, and its late report must not resurrect a row nobody is waiting on.
 * Likewise a late `progress` cannot demote a row that already finished.
 */
export function applyTransfer(
  rows: readonly TransferRow[],
  event: TransferEvent,
): TransferRow[] {
  switch (event.type) {
    case 'queued':
      if (rows.some((r) => r.id === event.id)) return [...rows];
      return [
        ...rows,
        {
          id: event.id,
          name: event.name,
          mimeType: event.mimeType,
          status: 'queued',
          bytesSent: 0,
          bytesTotal: event.bytesTotal,
          error: null,
        },
      ];
    case 'cleared':
      return rows.filter((r) => r.status !== 'done');
    case 'removed':
      return rows.filter((r) => r.id !== event.id);
    default:
      return rows.map((row) => {
        if (row.id !== event.id) return row;
        switch (event.type) {
          case 'begin':
            return ACTIVE.includes(row.status) ? { ...row, status: 'uploading' } : row;
          case 'progress':
            // Bytes at 100% stays `uploading` — `done` is an event, never an
            // inference from a byte count (doc 29 §4).
            return ACTIVE.includes(row.status)
              ? { ...row, status: 'uploading', bytesSent: event.bytesSent, bytesTotal: event.bytesTotal }
              : row;
          case 'processing':
            return ACTIVE.includes(row.status) ? { ...row, status: 'processing' } : row;
          case 'done':
            return { ...row, status: 'done', bytesSent: row.bytesTotal ?? row.bytesSent, error: null };
          case 'failed':
            // Bytes are KEPT: TUS retains its fingerprint, so retry resumes
            // from here rather than from zero (doc 30 §4).
            return { ...row, status: 'failed', error: event.error };
          case 'retried':
            return row.status === 'failed' ? { ...row, status: 'queued', error: null } : row;
        }
      });
  }
}

export type TrayTab = 'all' | 'active' | 'completed' | 'failed';

export const TRAY_TABS: readonly TrayTab[] = ['all', 'active', 'completed', 'failed'];

export function rowsForTab(rows: readonly TransferRow[], tab: TrayTab): TransferRow[] {
  switch (tab) {
    case 'all':
      return [...rows];
    case 'active':
      return rows.filter((r) => ACTIVE.includes(r.status));
    case 'completed':
      return rows.filter((r) => r.status === 'done');
    case 'failed':
      return rows.filter((r) => r.status === 'failed');
  }
}

/**
 * The minimized tray's one line — `2 uploading (25%)`, the Proton Drive shape.
 * Null when there is nothing to say, which is the signal to render no tray.
 */
export function trayTitle(rows: readonly TransferRow[]): string | null {
  if (rows.length === 0) return null;
  const active = rowsForTab(rows, 'active');
  if (active.length > 0) {
    const total = active.reduce((sum, r) => sum + (r.bytesTotal ?? 0), 0);
    const sent = active.reduce((sum, r) => sum + r.bytesSent, 0);
    const pct = total > 0 ? Math.round((sent / total) * 100) : 0;
    return `${active.length} uploading (${pct}%)`;
  }
  const failed = rowsForTab(rows, 'failed');
  if (failed.length > 0) return `${failed.length} failed`;
  return 'Done';
}
