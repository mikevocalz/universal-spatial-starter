'use client';
import { CalendarDatePicker } from '../CalendarDatePicker';
import { Section, Header, View, Text, Paragraph, Link, Details, Summary, List, ListItem } from '../html/elements.web';
import { Heading, Button } from '../html/host.web';
import { layoutEntries, wallTime, type CalendarEntry } from './layout';
export type { CalendarEntry } from './layout';
import './admin-schedule.css';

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
}

/** Browser-only calendar, shared by both admin hosts. Only computed event geometry uses inline styles. */
export function AdminSchedule({ day, onDayChange, title, entries, loading, error, truncated, onRefresh, description }: AdminScheduleProps) {
  const columns = Array.from(new Map(entries.map((entry) => [entry.resourceId, {
    id: entry.resourceId, label: entry.resourceLabel, timeZone: entry.timeZone,
  }])).values());
  const startHour = Math.min(8, ...entries.map((entry) => Math.floor(entry.startMinute / 60)));
  const endHour = Math.max(20, ...entries.map((entry) => Math.ceil(entry.endMinute / 60)));
  const scale = 1.05;
  const height = (endHour - startHour) * 60 * scale;
  return (
    <Section aria-label={title} aria-busy={loading} className="acme-admin acme-panel acme-schedule">
      <Header className="acme-schedule-header">
        <View className="acme-stack">
          <Heading>{title}</Heading>
          <Paragraph className="acme-muted">{description}</Paragraph>
        </View>
        <View className="acme-schedule-controls">
          <CalendarDatePicker label="Calendar date" value={day} onChange={onDayChange} />
          <Button type="button" onPress={onRefresh} disabled={loading} className="acme-action">Refresh</Button>
        </View>
      </Header>
      <Paragraph className="acme-muted">Read-only preview. Drag-to-reschedule will be enabled after the booking service supports atomic moves and conflict checks.</Paragraph>
      {error ? <Paragraph role="alert" className="acme-warning">{error}</Paragraph> : null}
      {truncated ? <Paragraph role="alert" className="acme-warning">More bookings exist than shown. This calendar is incomplete.</Paragraph> : null}
      {loading ? <Paragraph role="status">Loading appointments…</Paragraph> : null}
      {!loading && !error && !entries.length ? <Paragraph role="status">No appointments for this date.</Paragraph> : null}
      {!error && !loading && columns.length > 0 ? (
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
              <View key={column.id} className="acme-schedule-lane" style={{ height }}>
                {layoutEntries(entries.filter((entry) => entry.resourceId === column.id)).map((entry) => {
                  const time = wallTime(entry.startMinute) + '–' + wallTime(entry.endMinute);
                  return (
                    <View key={entry.id} className="acme-schedule-entry"
                      style={{
                        top: (entry.startMinute - startHour * 60) * scale,
                        height: Math.max(16, (entry.endMinute - entry.startMinute) * scale),
                        left: (entry.lane / entry.laneCount * 100) + '%',
                        width: (100 / entry.laneCount) + '%',
                      }}
                      title={entry.title + ' · ' + time + ' · ' + entry.status}
                    >
                      {entry.href ? <Link className="acme-title" href={entry.href}>{entry.title}</Link> : <Text className="acme-title">{entry.title}</Text>}
                      <Paragraph>{time} · {entry.status}</Paragraph>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
          <Details className="acme-schedule-alternative">
            <Summary>Appointment list (accessible alternative)</Summary>
            <List>
              {entries.map((entry) => (
                <ListItem key={entry.id}>
                  {entry.href ? <Link href={entry.href}>{entry.title}</Link> : entry.title}
                  {' · '}{entry.resourceLabel}{' · '}{wallTime(entry.startMinute)}–{wallTime(entry.endMinute)} · {entry.status}
                </ListItem>
              ))}
            </List>
          </Details>
        </View>
      ) : null}
    </Section>
  );
}
