// Wall-clock times in a named IANA time zone, turned into instants without a
// date library. An advisor offers "Tuesdays at 1:30 in New York"; the server
// stores UTC. Two local readings need care:
//   - a spring-forward gap (2:30 a.m. does not exist that day): no instant;
//   - a fall-back fold (1:30 a.m. happens twice): two instants an hour apart.
// Callers choose what to do with each; nothing here guesses silently.

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** True when `timeZone` is an IANA zone this runtime knows. */
export function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(0);
    return true;
  } catch {
    return false;
  }
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(timeZone: string): Intl.DateTimeFormat {
  let found = formatters.get(timeZone);
  if (found === undefined) {
    found = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    formatters.set(timeZone, found);
  }
  return found;
}

/** The local `YYYY-MM-DD` and `HH:MM` of an instant in `timeZone`. */
export function wallClock(instant: Date, timeZone: string): { day: string; time: string } {
  const parts = Object.fromEntries(formatter(timeZone).formatToParts(instant).map((part) => [part.type, part.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Minutes the zone is ahead of UTC at `instant`. */
function offsetMinutes(instant: number, timeZone: string): number {
  const { day, time } = wallClock(new Date(instant), timeZone);
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  const asUtc = Date.UTC(y!, m! - 1, d!, h!, min!);
  return Math.round((asUtc - Math.floor(instant / 60_000) * 60_000) / 60_000);
}

export type ZonedInstants =
  | { kind: 'invalid' }
  /** The wall time does not exist that day (spring forward). */
  | { kind: 'gap' }
  | { kind: 'single'; instant: Date }
  /** The wall time happens twice (fall back); `earlier` comes first. */
  | { kind: 'fold'; earlier: Date; later: Date };

/** Every instant at which `timeZone`'s clock reads `day` `time`. */
export function zonedInstants(day: string, time: string, timeZone: string): ZonedInstants {
  const date = DAY.exec(day);
  const clock = CLOCK.exec(time);
  if (!date || !clock || !isTimeZone(timeZone)) return { kind: 'invalid' };
  const [y, m, d] = [Number(date[1]), Number(date[2]), Number(date[3])];
  const naive = Date.UTC(y, m - 1, d, Number(clock[1]), Number(clock[2]));
  // Reject 2026-02-30 and friends: Date.UTC rolls them over.
  if (new Date(naive).toISOString().slice(0, 10) !== day) return { kind: 'invalid' };
  // Offsets a day either side bracket any transition near this reading.
  const candidates = new Set<number>();
  for (const probe of [naive - 86_400_000, naive, naive + 86_400_000]) {
    candidates.add(naive - offsetMinutes(probe, timeZone) * 60_000);
  }
  const matches = [...candidates]
    .filter((instant) => {
      const local = wallClock(new Date(instant), timeZone);
      return local.day === day && local.time === time;
    })
    .sort((a, b) => a - b);
  if (matches.length === 0) return { kind: 'gap' };
  if (matches.length === 1) return { kind: 'single', instant: new Date(matches[0]!) };
  return { kind: 'fold', earlier: new Date(matches[0]!), later: new Date(matches.at(-1)!) };
}

/** Adds whole calendar days to `YYYY-MM-DD`. */
export function addCalendarDays(day: string, days: number): string {
  const at = new Date(`${day}T12:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/** Keep elapsed duration. Drags stay within the displayed day; an explicit
 * reschedule may end after midnight. Neither guesses a repeated start time. */
export function calendarMoveRange(day: string, time: string, timeZone: string, durationMinutes: number, allowOvernight = false) {
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1) return { kind: 'invalid' } as const;
  const start = zonedInstants(day, time, timeZone);
  if (start.kind !== 'single') return start;
  const end = new Date(start.instant.getTime() + durationMinutes * 60_000);
  if (!allowOvernight && wallClock(new Date(end.getTime() - 1), timeZone).day !== day) return { kind: 'overrun' } as const;
  return { kind: 'single', start: start.instant, end } as const;
}
