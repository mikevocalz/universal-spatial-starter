// The hand-off from AR measuring to the room editor: `/spaces/new` with the
// floor's size in whole millimetres. The editor reads w, d, h and measured.
const MIN_MM = 1000;
const MAX_MM = 30000;
const MAX_HEIGHT_MM = 8000;

const clampMm = (metres: number) => Math.min(MAX_MM, Math.max(MIN_MM, Math.round(metres * 1000)));

/** A typed ceiling height in mm, or null when it is not a whole number from 1000 to 8000. */
export function parseHeightMm(text: string): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const mm = Number(text.trim());
  return mm >= MIN_MM && mm <= MAX_HEIGHT_MM ? mm : null;
}

export function measuredRoomHref(widthM: number, depthM: number, heightMm: number): string {
  const params = new URLSearchParams({ w: String(clampMm(widthM)), d: String(clampMm(depthM)), h: String(heightMm), measured: 'ar-plane' });
  return `/spaces/new?${params.toString()}`;
}
