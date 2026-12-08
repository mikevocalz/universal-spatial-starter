import type { Slot } from './types.ts';

type CalendarSlot = Pick<Slot, 'startsAt' | 'endsAt' | 'status'>;
function dayStart(day: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const [year, month, date] = day.split('-').map(Number);
  const result = new Date(0);
  result.setFullYear(year!, month! - 1, date!);
  result.setHours(0, 0, 0, 0);
  return dayKey(result) === day ? result : undefined;
}
function dayKey(date: Date): string {
  return [String(date.getFullYear()).padStart(4,'0'), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
/** The same canonical booking can intersect two civil days. Do not count its
 * midnight end as an extra day; canceled/open slots are not appointments. */
function interval(slot: CalendarSlot): { start: Date; end: Date } | undefined {
  if (slot.status !== 'booked') return undefined;
  const start = new Date(slot.startsAt), end = new Date(slot.endsAt);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) || end <= start) return undefined;
  return { start, end };
}
export function appointmentCounts(slots: readonly CalendarSlot[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const slot of slots) {
    const time = interval(slot);
    if (!time) continue;
    const day = new Date(time.start);
    day.setHours(0,0,0,0);
    // Consultations are limited by the server; bound any malformed long range.
    for (let n=0; day < time.end && n<2; n++) {
      const key = dayKey(day);
      counts[key] = (counts[key] ?? 0) + 1;
      day.setDate(day.getDate()+1);
    }
  }
  return counts;
}
export function appointmentsOnDay<T extends CalendarSlot>(slots: readonly T[], day: string): T[] {
  const start = dayStart(day);
  if (!start) return [];
  const end = new Date(start);
  end.setDate(end.getDate()+1);
  return slots.filter((slot) => {
    const time = interval(slot);
    return time !== undefined && time.start < end && time.end > start;
  });
}

/** The confirmed move replaces the original row rather than adding a second appointment. */
export function replaceConsultation<T extends Pick<Slot, 'id' | 'startsAt'>>(slots: readonly T[], saved: T, previousId = saved.id): T[] {
  return [...slots.filter((slot) => slot.id !== previousId && slot.id !== saved.id), saved]
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

type ConsultationJoinSlot = Pick<Slot, 'status' | 'canJoin' | 'startsAt' | 'endsAt'>;
type ConsultationJoinState = { kind: 'ready' } | { kind: 'early'; opensAt: string } | { kind: 'hidden' };

/** The clock only controls the opening hint; the server alone can enable Join. */
export function consultationJoinState(slot: ConsultationJoinSlot, observedAt: number): ConsultationJoinState {
  if (slot.status !== 'booked') return { kind: 'hidden' };
  if (slot.canJoin) return { kind: 'ready' };
  const opensAt = Date.parse(slot.startsAt) - 10 * 60_000;
  if (observedAt < opensAt && opensAt < Date.parse(slot.endsAt)) {
    return { kind: 'early', opensAt: new Date(opensAt).toISOString() };
  }
  return { kind: 'hidden' };
}
