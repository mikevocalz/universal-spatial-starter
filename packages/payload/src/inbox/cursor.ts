import type { Where } from 'payload';

export interface MessageCursor { at: string; id?: number }

/** Timestamp-only cursors are still accepted for older clients. */
export function parseMessageCursor(value: unknown): MessageCursor | undefined {
  if (typeof value !== 'string' || value.length > 40) return undefined;
  const [stamp, suffix, extra] = value.split('~');
  if (!stamp || extra !== undefined) return undefined;
  const date = new Date(stamp);
  if (Number.isNaN(date.getTime())) return undefined;
  if (suffix === undefined) return { at: date.toISOString() };
  const id = Number(suffix);
  if (!/^[1-9]\d{0,9}$/.test(suffix) || id > 2147483647) return undefined;
  return { at: date.toISOString(), id };
}

export function messageCursorToken(cursor: MessageCursor): string {
  return cursor.id === undefined ? cursor.at : `${cursor.at}~${cursor.id}`;
}

export function messageCursorFilter(cursor: MessageCursor, direction: 'after' | 'before'): Where {
  const comparison = direction === 'after' ? 'greater_than' : 'less_than';
  const time: Where = { createdAt: { [comparison]: cursor.at } };
  if (cursor.id === undefined) return time;
  return { or: [time, { and: [{ createdAt: { equals: cursor.at } }, { id: { [comparison]: cursor.id } }] }] };
}
