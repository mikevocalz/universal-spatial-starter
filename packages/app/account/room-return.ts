type Measurements = { w?: number; d?: number; h?: number; measured?: string };

export function roomReturnToken(id: string, { w, d, h, measured }: Measurements = {}) {
  if (id !== 'new') return /^\d+$/.test(id) ? 'room-' + id : 'room-new';
  const values = [w, d, h].map((n, i) => n && Number.isInteger(n) && n >= 1000 && n <= (i === 2 ? 8000 : 30000) ? String(n) : '');
  return values.some(Boolean) || measured === 'ar-plane' ? 'room-new~' + [...values, measured === 'ar-plane' ? 'ar' : ''].join('~') : 'room-new';
}

export function parseRoomReturn(from: string | undefined | null) {
  const parts = /^room-(new|[0-9]+)(?:~(\d{0,5})~(\d{0,5})~(\d{0,4})~(ar)?)?$/.exec(from ?? '');
  if (!parts) return;
  const [, id, w, d, h, measured] = parts;
  const query: Record<string, string> = {};
  if (id === 'new') {
    for (const [key, n] of Object.entries({ w, d, h })) if (n && +n >= 1000 && +n <= (key === 'h' ? 8000 : 30000)) query[key] = n;
    if (measured === 'ar') query.measured = 'ar-plane';
  }
  return { id: id!, query };
}

/** Carry only an existing internal destination through sign-up and verification. */
export function authContinuation(value: string | null | undefined) {
  if (/^call-[0-9]{1,15}$/.test(value ?? '')) return value!;
  if (value === 'consultations' || value === 'studio-plans' || value === 'membership' || parseRoomReturn(value)) return value!;
  return undefined;
}

export function withContinuation(path: string, from: string | undefined) {
  return from ? path + (path.includes('?') ? '&' : '?') + 'from=' + encodeURIComponent(from) : path;
}

export function webReturnPath(from: string | null | undefined) {
  const room = parseRoomReturn(from);
  if (room) {
    const query = new URLSearchParams(room.query).toString();
    return '/spaces/' + room.id + (query ? '?' + query : '');
  }
  if (from && /^call-[0-9]{1,15}$/.test(from)) return '/consultations/' + from.slice(5) + '/call';
  if (from === 'consultations') return '/consultations';
  if (from === 'studio-plans') return '/account/membership/plans';
  if (from === 'membership') return '/account/membership';
  return '/account';
}
