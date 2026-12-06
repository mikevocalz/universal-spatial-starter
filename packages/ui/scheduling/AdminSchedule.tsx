'use client';
import { useId, useState, type DragEvent } from 'react';
import { CalendarDatePicker } from '../CalendarDatePicker';
import { useInstanceStore, useStore } from '../use-instance-store';
import { Section, Header, View, Text, Paragraph, Link, Details, Summary, List, ListItem, Label, Input } from '../html/elements.web';
import { Heading, Button } from '../html/host.web';
import { dropMinute, layoutEntries, parseWallTime, wallTime, type CalendarEntry } from './layout';
import './admin-schedule.css';
export type { CalendarEntry } from './layout';

/** Moves `entry` to start at `startMinute` on the shown day. Resolves to an error message, or undefined once saved. */
export type ScheduleMove = (entry: CalendarEntry, startMinute: number) => Promise<string | undefined>;

export interface AdminScheduleProps {
  day: string;
  onDayChange: (day: string) => void;
  title: string;
  entries: readonly CalendarEntry[];
  loading?: boolean;
  error?: string;
  truncated?: boolean;
  onRefresh: () => void;
  description: string;
  /** When set, entries with a `revision` can be dragged, or moved from the list with the keyboard. */
  onMove?: ScheduleMove;
  /** Enable a destination date and duration in the appointment list. Drags stay on the shown day. */
  reschedule?: {
    minDuration: number;
    maxDuration: number;
    submit: (entry: CalendarEntry, day: string, startMinute: number, durationMinutes: number) => Promise<string | undefined>;
  };
  /** Alternate instructions for hosts with their own scheduling controls. */
  listInstructions?: string;
  /** Snap for drags and the time field, in minutes. */
  moveStep?: number;
}

const DRAG_TYPE = 'application/x-acme-schedule-entry';
const elapsedMinutes = (entry: CalendarEntry) => entry.durationMinutes ?? (entry.endMinute - entry.startMinute);
const shownTime = (entry: CalendarEntry) => entry.timeLabel ?? (wallTime(entry.startMinute) + '–' + wallTime(entry.endMinute));

/** Browser-only calendar, shared by both admin hosts. Only computed event geometry uses inline styles. */
export function AdminSchedule({ day, onDayChange, title, entries, loading, error, truncated, onRefresh, description, onMove, reschedule, listInstructions, moveStep = 15 }: AdminScheduleProps) {
  const listId = useId();
  const [pending, setPending] = useState<string>();
  const [notice, setNotice] = useState<{ tone: 'status' | 'alert'; text: string }>();
  type Draft = { day?: string; time?: string; duration?: string };
  const draftStore = useInstanceStore<{ drafts: Record<string, Draft> }>(() => ({ drafts: {} }));
  const drafts = useStore(draftStore, (state) => state.drafts);
  function updateDraft(id: string, update: Draft) {
    draftStore.setState(({ drafts }) => ({ drafts: { ...drafts, [id]: { ...drafts[id], ...update } } }));
  }
  const columns = Array.from(new Map(entries.map((entry) => [entry.resourceId, {
    id: entry.resourceId, label: entry.resourceLabel, timeZone: entry.timeZone,
  }])).values());
  const startHour = Math.min(8, ...entries.map((entry) => Math.floor(entry.startMinute / 60)));
  const endHour = Math.max(20, ...entries.map((entry) => Math.ceil(entry.endMinute / 60)));
  const scale = 1.05;
  const height = (endHour - startHour) * 60 * scale;
  const movable = (entry: CalendarEntry) => onMove !== undefined && entry.revision !== undefined;
  const busy = loading === true || pending !== undefined;

  async function move(entry: CalendarEntry, startMinute: number, details?: { day: string; duration: number }) {
    if (!onMove || busy || (startMinute === entry.startMinute &&
      (!details || (details.day === day && details.duration === elapsedMinutes(entry))))) return;
    const target = (details ? details.day + ' at ' : '') + wallTime(startMinute);
    setPending(entry.id);
    setNotice({ tone: 'status', text: 'Moving ' + entry.title + ' to ' + target + '…' });
    try {
      const problem = await (details && reschedule
        ? reschedule.submit(entry, details.day, startMinute, details.duration)
        : onMove(entry, startMinute));
      setNotice(problem
        ? { tone: 'alert', text: problem }
        : { tone: 'status', text: entry.title + ' moved to ' + target + '.' });
      if (!problem) draftStore.setState(({ drafts: { [entry.id]: _dropped, ...rest } }) => ({ drafts: rest }));
    } catch {
      setNotice({ tone: 'alert', text: 'The move was not saved. Refresh to check the latest time.' });
    } finally {
      setPending(undefined);
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>, resourceId: string) {
    const id = event.dataTransfer.getData(DRAG_TYPE);
    const entry = entries.find((candidate) => candidate.id === id);
    if (!entry) return;
    event.preventDefault();
    if (entry.resourceId !== resourceId) {
      setNotice({ tone: 'alert', text: 'Move ' + entry.title + ' within its own column.' });
      return;
    }
    const offset = event.clientY - event.currentTarget.getBoundingClientRect().top;
    void move(entry, dropMinute(offset, scale, startHour, moveStep, elapsedMinutes(entry)));
  }

  function submitDraft(entry: CalendarEntry) {
    const draft = drafts[entry.id];
    const minute = parseWallTime(draft?.time ?? wallTime(entry.startMinute), reschedule ? 1 : moveStep);
    if (reschedule) {
      const duration = Number(draft?.duration ?? elapsedMinutes(entry));
      const destination = draft?.day ?? day;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(destination) || minute === undefined ||
          !Number.isInteger(duration) || duration < reschedule.minDuration || duration > reschedule.maxDuration) {
        setNotice({ tone: 'alert', text: 'Choose a valid date, start time, and a duration of ' +
          reschedule.minDuration + ' to ' + reschedule.maxDuration + ' minutes.' });
        return;
      }
      void move(entry, minute, { day: destination, duration });
      return;
    }
    if (minute === undefined || minute + elapsedMinutes(entry) > 1440) {
      setNotice({ tone: 'alert', text: 'Enter a start time for ' + entry.title + ' in ' + moveStep + '-minute intervals. The appointment must end on this day.' });
      return;
    }
    void move(entry, minute);
  }

  return (
    <Section aria-label={title} aria-busy={busy} className="acme-admin acme-panel acme-schedule">
      <Header className="acme-schedule-header">
        <View className="acme-stack">
          <Heading>{title}</Heading>
          <Paragraph className="acme-muted">{description}</Paragraph>
        </View>
        <View className="acme-schedule-controls">
          <CalendarDatePicker label="Calendar date" value={day} disabled={pending !== undefined} onChange={(date) => { if (pending === undefined && date !== day) { draftStore.setState({ drafts: {} }); onDayChange(date); } }} />
          <Button type="button" onPress={onRefresh} disabled={busy} className="acme-action">Refresh</Button>
        </View>
      </Header>
      {onMove
        ? <Paragraph className="acme-muted">{reschedule ? 'Drag an appointment to a new time on this day, or change its date, start and duration in the appointment list below.' : 'Drag an appointment to a new time, or change its start in the appointment list below.'} If the time is taken or the appointment changed elsewhere, it stays where it was.</Paragraph>
        : <Paragraph className="acme-muted">{listInstructions ?? "View only. Change a booking from its own page."}</Paragraph>}
      {/* Kept mounted so screen readers announce each change of progress. */}
      {onMove ? <Paragraph role="status" className="acme-schedule-live">{notice?.tone === 'status' ? notice.text : ''}</Paragraph> : null}
      {notice?.tone === 'alert' ? <Paragraph role="alert" className="acme-warning">{notice.text}</Paragraph> : null}
      {error ? <Paragraph role="alert" className="acme-warning">{error}</Paragraph> : null}
      {truncated ? <Paragraph role="alert" className="acme-warning">More bookings exist than shown. This calendar is incomplete.</Paragraph> : null}
      {loading ? <Paragraph role="status">Loading appointments…</Paragraph> : null}
      {!loading && !error && !entries.length ? <Paragraph role="status">No appointments for this date.</Paragraph> : null}
      {/* A host may keep showing the last entries while it reloads, so focus in the list survives a move. */}
      {!error && columns.length > 0 ? (
        <View className="acme-schedule-scroll">
          <View className="acme-schedule-grid" style={{ gridTemplateColumns: '64px repeat(' + columns.length + ', minmax(170px, 1fr))', minWidth: 64 + columns.length * 170 }}>
            <View className="acme-schedule-time-label">Time</View>
            {columns.map((column) => (
              <View key={column.id} className="acme-schedule-column-label">
                {column.label}
                {column.timeZone ? <Paragraph className="acme-muted">{column.timeZone}</Paragraph> : null}
              </View>
            ))}
            <View className="acme-schedule-time-axis" style={{ height }}>
              {Array.from({ length: endHour - startHour }, (_, index) => (
                <Text key={index} className="acme-schedule-tick" style={{ top: index * 60 * scale }}>
                  {wallTime((startHour + index) * 60)}
                </Text>
              ))}
            </View>
            {columns.map((column) => (
              <View key={column.id} className="acme-schedule-lane" style={{ height }}
                onDragOver={onMove ? (event: DragEvent<HTMLDivElement>) => { if (event.dataTransfer.types.includes(DRAG_TYPE)) event.preventDefault(); } : undefined}
                onDrop={onMove ? (event: DragEvent<HTMLDivElement>) => onDrop(event, column.id) : undefined}>
                {layoutEntries(entries.filter((entry) => entry.resourceId === column.id)).map((entry) => {
                  const time = shownTime(entry);
                  const canDrag = movable(entry) && !busy;
                  return (
                    <View key={entry.id}
                      className={'acme-schedule-entry' + (canDrag ? ' acme-schedule-entry-movable' : '') + (pending === entry.id ? ' acme-schedule-entry-pending' : '')}
                      style={{
                        top: (entry.startMinute - startHour * 60) * scale,
                        height: Math.max(16, (entry.endMinute - entry.startMinute) * scale),
                        left: (entry.lane / entry.laneCount * 100) + '%',
                        width: (100 / entry.laneCount) + '%',
                      }}
                      title={entry.title + ' · ' + time + ' · ' + entry.status}
                      draggable={canDrag}
                      onDragStart={canDrag ? (event: DragEvent<HTMLDivElement>) => { event.dataTransfer.setData(DRAG_TYPE, entry.id); event.dataTransfer.effectAllowed = 'move'; } : undefined}
                    >
                      {entry.href ? <Link className="acme-title" href={entry.href} draggable={false}>{entry.title}</Link> : <Text className="acme-title">{entry.title}</Text>}
                      <Paragraph>{time} · {entry.status}</Paragraph>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
          <Details className="acme-schedule-alternative" open={onMove ? true : undefined}>
            <Summary>{onMove ? 'Appointment list (move with the keyboard)' : 'Appointment list (accessible alternative)'}</Summary>
            <List>
              {entries.map((entry) => {
                const field = listId + '-' + entry.id;
                return (
                  <ListItem key={entry.id}>
                    {entry.href ? <Link href={entry.href}>{entry.title}</Link> : entry.title}
                    {' · '}{entry.resourceLabel}{' · '}{shownTime(entry)} · {entry.status}
                    {movable(entry) ? (
                      <View className="acme-schedule-move">
                        {reschedule ? <CalendarDatePicker label={'New date for ' + entry.title}
                          value={drafts[entry.id]?.day ?? day} disabled={busy}
                          onChange={(day) => updateDraft(entry.id, { day })} /> : null}
                        <Label htmlFor={field}>New start for {entry.title}, now {wallTime(entry.startMinute)}</Label>
                        <Input id={field} type="time" min="00:00" step={(reschedule ? 1 : moveStep) * 60} className="acme-control" disabled={busy}
                          value={drafts[entry.id]?.time ?? wallTime(entry.startMinute)}
                          onChange={(event) => updateDraft(entry.id, { time: event.currentTarget.value })}
                          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); submitDraft(entry); } }} />
                        {reschedule ? <>
                          <Label htmlFor={field + '-duration'}>Duration in minutes for {entry.title}</Label>
                          <Input id={field + '-duration'} type="number" min={reschedule.minDuration} max={reschedule.maxDuration}
                            step={1} value={drafts[entry.id]?.duration ?? elapsedMinutes(entry)} disabled={busy} className="acme-control"
                            onChange={(event) => updateDraft(entry.id, { duration: event.currentTarget.value })}
                            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); submitDraft(entry); } }} />
                        </> : null}
                        <Button type="button" onPress={() => submitDraft(entry)} disabled={busy} className="acme-action">
                          {pending === entry.id ? 'Moving…' : 'Move'}
                        </Button>
                      </View>
                    ) : null}
                  </ListItem>
                );
              })}
            </List>
          </Details>
        </View>
      ) : null}
    </Section>
  );
}
