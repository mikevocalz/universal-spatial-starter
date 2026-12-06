'use client';
import { useCallback, useEffect } from 'react';
import { AUTH_SCREENS } from '@acme/auth';
import { Link } from 'solito/link';
import { Button, CalendarDatePicker, CalendarMonthGrid, CalendarTimePicker, calendarDayKey, localAppointmentStart, ErrorMessage, TextField } from '@acme/ui';
import { LINK_TEXT } from '@acme/ui/control-look';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { appointmentCounts, appointmentsOnDay, consultationJoinState } from '../../inbox/appointment-calendar';
import { consultationsCopy as copy } from '../../copy/consultations';
import { bookSlot, cancelSlot, InboxError, listMySlots, listOpenSlots, offerSlot } from '../../inbox/api';
import type { Slot, Topic } from '../../inbox/types';
import { ActionButton, LiveStatus, SessionSkeleton } from '../account/parts';
import { RouteButton } from '../account/route-button';
import { useFields } from './local-state';
import { ChoiceGroup, formatWhen, InboxPage, isAdvisor, SignedOutNotice, useInboxSession } from './parts';
import { LazyEmptyState as EmptyState } from '../../content/lazy-empty-state';

const message = (error: unknown) => (error instanceof InboxError ? error.message : String(error));

/** A booking, or an advisor's own open slot: when, with whom, and what can be done now. */
function BookingRow({ slot, observedAt, onChanged }: { slot: Slot; observedAt: number; onChanged: () => void }) {
  const [{ confirming, busy, error }, set] = useFields<{ confirming: boolean; busy: boolean; error: string | undefined }>(() => ({ confirming: false, busy: false, error: undefined }));
  const setConfirming = (value: boolean) => set('confirming', value);
  const setBusy = (value: boolean) => set('busy', value);
  const setError = (value: string | undefined) => set('error', value);
  const other = slot.you === 'customer' ? slot.staff : slot.customer;
  const join = consultationJoinState(slot, observedAt);

  const cancel = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await cancelSlot(slot.id);
      onChanged();
    } catch (caught) {
      setError(message(caught));
      setBusy(false);
    }
  };

  return (
    <View role="listitem" className="gap-3 border-t border-border py-4">
      <Text className="font-display text-lg font-semibold tabular-nums text-text">{formatWhen(slot.startsAt)}</Text>
      <Text className="font-sans text-base text-text-muted">{slot.status === 'open' ? copy.openSlotStaff : other ? copy.withPerson(other.name) : ''}</Text>
      {slot.note ? <Text className="font-sans text-base text-text">{slot.note}</Text> : null}
      {slot.customerNote ? <Text className="font-sans text-base text-text">{slot.customerNote}</Text> : null}
      <LiveStatus>
        <ErrorMessage message={error} />
        {confirming ? <P className="my-0 font-sans text-base text-text">{copy.confirmCancel}</P> : null}
      </LiveStatus>
      <View className="flex-row flex-wrap items-center gap-3">
        {join.kind === 'ready' ? (
          <RouteButton href={`/consultations/${slot.id}/call`} title={copy.join} />
        ) : null}
        {join.kind === 'early' ? <View className="items-start gap-1">
          <Button title={copy.join} variant="outline" size="lg" disabled />
          <Text className="font-sans text-sm text-text-muted">{copy.joinOpensAt(formatWhen(join.opensAt))}</Text>
        </View> : null}
        {confirming ? (
          <>
            <ActionButton title={busy ? copy.cancelling : copy.cancel} look="secondary" loading={busy} onPress={() => void cancel()} />
            <ActionButton title={copy.keep} look="secondary" onPress={() => setConfirming(false)} />
          </>
        ) : (
          // Cancelling asks first; until then it is the quietest control in the row.
          <Button title={copy.cancel} variant="ghost" destructive size="lg" onPress={() => setConfirming(true)} />
        )}
        {slot.conversationId ? (
          <Link href={`/inbox/${slot.conversationId}`}>
            <View className="min-h-11 justify-center rounded-xs in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
              <Text className={`font-sans text-base font-semibold ${LINK_TEXT}`}>{copy.openThread}</Text>
            </View>
          </Link>
        ) : null}
      </View>
    </View>
  );
}

/** A customer picks a topic and books one of the open times. */
function BookPanel({ onBooked }: { onBooked: () => void }) {
  // `loaded` is keyed by topic, so switching topics shows the skeleton until the new list arrives.
  const [{ topic, loaded, busy, status }, set] = useFields<{
    topic: Topic;
    loaded: { topic: Topic; slots: Slot[] } | undefined;
    busy: string | undefined;
    status: { error?: string; done?: string };
  }>(() => ({ topic: 'design', loaded: undefined, busy: undefined, status: {} }));
  const slots = loaded?.topic === topic ? loaded.slots : undefined;
  const setBusy = (value: string | undefined) => set('busy', value);
  const setStatus = (value: { error?: string; done?: string }) => set('status', value);

  const load = useCallback(async () => {
    try {
      set('loaded', { topic, slots: await listOpenSlots(topic) });
    } catch (caught) {
      set('status', { error: message(caught) });
    }
  }, [topic, set]);

  useEffect(() => {
    let live = true;
    listOpenSlots(topic)
      .then((found) => {
        if (live) set('loaded', { topic, slots: found });
      })
      .catch((caught: unknown) => {
        if (live) set('status', { error: message(caught) });
      });
    return () => {
      live = false;
    };
  }, [topic, set]);

  const book = async (slot: Slot) => {
    if (busy) return;
    setBusy(slot.id);
    setStatus({});
    try {
      await bookSlot(slot.id);
      setStatus({ done: copy.booked });
      onBooked();
      await load();
    } catch (caught) {
      setStatus({ error: message(caught) });
      await load();
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <Section aria-labelledby="consult-book-heading" className="gap-4 border-t border-border pt-8">
      <H2 id="consult-book-heading" className="my-0 font-display text-2xl font-semibold text-text">
        {copy.bookHeading}
      </H2>
      <ChoiceGroup
        label={copy.topicLabel}
        options={(['design', 'sales'] as const).map((value) => ({ value, label: copy.topics[value] }))}
        value={topic}
        onChange={(value) => { setStatus({}); set('topic', value as Topic); }}
      />
      <LiveStatus>
        <ErrorMessage message={status.error} />
        {status.done ? <Text className="font-sans text-base font-semibold text-text">{status.done}</Text> : null}
      </LiveStatus>
      {status.error && <ActionButton title="Retry available times" look="secondary" onPress={() => { setStatus({}); void load(); }} />}
      {slots === undefined && !status.error ? <SessionSkeleton label={copy.loading} /> : null}
      {slots !== undefined && slots.length === 0 ? <P className="my-0 font-sans text-base text-text-muted">{copy.noSlots}</P> : null}
      {slots?.length === 0 && <RouteButton href="/inbox" title="Message Atelier" look="secondary" />}
      <View role="list" className="border-t border-border">
        {(slots ?? []).map((slot) => (
          <View role="listitem" key={slot.id} className="flex-row flex-wrap items-center justify-between gap-3 border-b border-border py-3">
            <View className="min-w-0 flex-1 gap-0.5">
              <Text className="font-display text-lg font-semibold tabular-nums text-text">{formatWhen(slot.startsAt)}</Text>
              {slot.staff ? <Text className="font-sans text-sm text-text-muted">{copy.withPerson(slot.staff.name)}</Text> : null}
              {slot.note ? <Text className="font-sans text-sm text-text-muted">{slot.note}</Text> : null}
            </View>
            <ActionButton title={busy === slot.id ? copy.booking : copy.book} look="secondary" loading={busy === slot.id} onPress={() => void book(slot)} />
          </View>
        ))}
      </View>
    </Section>
  );
}

function localStart(date:string,time:string):Date|undefined {
  const value=localAppointmentStart(date,time);
  return value&&value.getTime()>Date.now()?value:undefined;
}
function initialOfferDate(){const date=new Date();date.setDate(date.getDate()+1);return calendarDayKey(date);}

/** An advisor offers a time customers can book. */
function OfferPanel({ onOffered, primary }: { onOffered: () => void; primary: boolean }) {
  const [{ date, time, minutes, note, busy, status }, set] = useFields<{
    date: string;
    time: string;
    minutes: number;
    note: string;
    busy: boolean;
    status: { error?: string; done?: string };
  }>(() => ({ date: initialOfferDate(), time: '09:00', minutes: 45, note: '', busy: false, status: {} }));
  const setDate = (value: string) => set('date', value);
  const setTime = (value: string) => set('time', value);
  const setNote = (value: string) => set('note', value);
  const setBusy = (value: boolean) => set('busy', value);
  const setStatus = (value: { error?: string; done?: string }) => set('status', value);

  const offer = async () => {
    if (busy) return;
    const start = localStart(date, time);
    if (!start) return setStatus({ error: copy.invalidTime });
    setBusy(true);
    setStatus({});
    try {
      await offerSlot({ startsAt: start.toISOString(), endsAt: new Date(start.getTime() + minutes * 60_000).toISOString(), note: note.trim() || undefined });
      setStatus({ done: copy.offered });
      setDate(initialOfferDate());
      setTime('09:00');
      setNote('');
      onOffered();
    } catch (caught) {
      setStatus({ error: message(caught) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section aria-labelledby="consult-offer-heading" className="gap-4 border-t border-border pt-8">
      <H2 id="consult-offer-heading" className="my-0 font-display text-2xl font-semibold text-text">
        {copy.offerHeading}
      </H2>
      <View className="gap-3 md:flex-row">
        <View className="md:flex-1">
          <CalendarDatePicker label={copy.dateLabel} value={date} onChange={setDate} min={calendarDayKey(new Date())} disabled={busy} />
        </View>
        <View className="md:flex-1">
          <CalendarTimePicker label={copy.timeLabel} value={time} onChange={setTime} disabled={busy} />
        </View>
      </View>
      <ChoiceGroup
        label={copy.durationLabel}
        options={copy.durations.map((value) => ({ value: String(value), label: copy.minutes(value) }))}
        value={String(minutes)}
        onChange={(value) => set('minutes', Number(value))}
      />
      <TextField surface="raised" label={copy.noteLabel} value={note} onChangeText={setNote} maxLength={240} />
      <LiveStatus>
        <ErrorMessage message={status.error} />
        {status.done ? <Text className="font-sans text-base font-semibold text-text">{status.done}</Text> : null}
      </LiveStatus>
      <ActionButton title={busy ? copy.offering : copy.offer} look={primary ? 'primary' : 'secondary'} loading={busy} onPress={() => void offer()} />
    </Section>
  );
}

/**
 * Video consultations: the reader's bookings with Join and Cancel; customers
 * book open times, advisors offer them. The call itself is
 * /consultations/[id]/call.
 */
export function ConsultationsScreen() {
  const { signedIn, pending, role } = useInboxSession();
  const [{ bookings, error, selectedDay }, set] = useFields<{ bookings: { slots: Slot[]; observedAt: number } | undefined; error: string | undefined; selectedDay: string | undefined }>(() => ({ bookings: undefined, error: undefined, selectedDay: undefined }));
  const mine = bookings?.slots;
  const calendarEntries = appointmentCounts(mine ?? []);
  const visibleSlots = selectedDay === undefined ? (mine ?? []) : appointmentsOnDay(mine ?? [], selectedDay);

  const load = useCallback(async () => {
    try {
      const slots = await listMySlots();
      set('bookings', { slots, observedAt: Date.now() });
      set('error', undefined);
    } catch (caught) {
      set('error', message(caught));
    }
  }, [set]);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    const read = () =>
      listMySlots()
        .then((slots) => {
          if (!live) return;
          set('bookings', { slots, observedAt: Date.now() });
          set('error', undefined);
        })
        .catch((caught: unknown) => {
          if (live) set('error', message(caught));
        });
    void read();
    // Join opens ten minutes before the start; re-read so the button appears without a reload.
    const timer = setInterval(() => void read(), 60_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [signedIn, set]);

  if (pending) {
    return (
      <InboxPage title={copy.title}>
        <SessionSkeleton label={copy.loading} />
      </InboxPage>
    );
  }
  if (!signedIn) {
    return (
      <InboxPage title={copy.title}>
        <SignedOutNotice id="consult-signed-out" href={AUTH_SCREENS.signIn + '?from=consultations'} heading={copy.signedOutHeading} body={copy.intro} action={copy.signIn} />
      </InboxPage>
    );
  }

  return (
    <InboxPage title={copy.title}>
      <P className="my-0 font-sans text-lg text-text-muted">{copy.intro}</P>
      {role === 'customer' && !mine?.some(slot => slot.status === 'booked') ? <BookPanel key="book-slot" onBooked={() => void load()} /> : null}
      <Section aria-labelledby="consult-mine-heading" className="gap-2 border-t border-border pt-8">
        <H2 id="consult-mine-heading" className="my-0 font-display text-2xl font-semibold text-text">
          {copy.mineHeading}
        </H2>
        <LiveStatus>
          <ErrorMessage message={error} />
        </LiveStatus>
        {mine === undefined && error === undefined ? <SessionSkeleton label={copy.loading} /> : null}
        {mine !== undefined && mine.length > 0 ? (
          <View className="gap-3">
            <CalendarMonthGrid value={selectedDay ?? calendarDayKey(new Date())} onChange={(day) => set('selectedDay', day)} eventCounts={calendarEntries} allowReselect label={copy.calendarHeading} />
            <Button title={copy.allUpcoming} variant="ghost" size="lg" onPress={() => set('selectedDay', undefined)} />
            {selectedDay !== undefined && visibleSlots.length === 0 ? <P className="my-0 font-sans text-base text-text-muted">{copy.noAppointmentsOnDay}</P> : null}
          </View>
        ) : null}
        {mine !== undefined && mine.length === 0 ? <EmptyState motif="empty" title={copy.mineEmpty} description={copy.mineEmptyBody} /> : null}
        <View role="list">
          {bookings ? visibleSlots.map((slot) => (
            <BookingRow key={slot.id} slot={slot} observedAt={bookings.observedAt} onChanged={() => void load()} />
          )) : null}
        </View>
      </Section>

      {role === 'customer' && mine?.some(slot => slot.status === 'booked') ? <BookPanel key="book-slot" onBooked={() => void load()} /> : null}
      {/* One solid action per view: a call that can be joined now outranks offering a new time. */}
      {isAdvisor(role) ? <OfferPanel primary={!mine?.some((slot) => slot.status === 'booked' && slot.canJoin)} onOffered={() => void load()} /> : null}
    </InboxPage>
  );
}
