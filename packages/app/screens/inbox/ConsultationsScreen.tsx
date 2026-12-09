'use client';
import { useCallback, useEffect, useRef } from 'react';
import { AUTH_SCREENS } from '@acme/auth';
import { Link } from 'solito/link';
import { Button, CalendarDatePicker, CalendarMonthGrid, CalendarTimePicker, calendarDayKey, localAppointmentStart, ErrorMessage, TextField } from '@acme/ui';
import { LINK_TEXT } from '@acme/ui/control-look';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { appointmentCounts, appointmentsOnDay, consultationJoinState, replaceConsultation } from '../../inbox/appointment-calendar';
import { bookingCopyFor, bookingDisplayTime, bookingFailureMessage } from '../../copy/consultations-localized';
import type { WebLanguage } from '../../copy/web-language';
import { bookSlot, cancelSlot, InboxError, listMoveOptions, listMySlots, listOpenSlots, moveSlot, offerSlot } from '../../inbox/api';
import type { ConsultationMoveOption, Slot, Topic } from '../../inbox/types';
import { ActionButton, LiveStatus, SessionSkeleton } from '../account/parts';
import { RouteButton } from '../account/route-button';
import { useFields } from './local-state';
import { ChoiceGroup, formatWhen, isAdvisor, SignedOutNotice, useInboxSession } from './parts';
import { StorefrontSectionPage } from '../StorefrontSectionPage';
import { StorefrontSectionPhoto } from '../StorefrontSectionPhoto';
import { StaffConsultationsLayout } from './staff-consultations-layout';

type BookingFailure = { message: string; status?: number };

const failure = (error: unknown): BookingFailure => error instanceof InboxError
  ? { message: error.message, status: error.status }
  : { message: String(error) };

function ChangeTime({ slot, language, onClose, onChanged, onMoved }: {
  slot: Slot; language: WebLanguage; onClose: () => void; onChanged: () => void; onMoved: (slot: Slot) => void;
}) {
  const copy = bookingCopyFor(language);
  const [{ options, loadError, moveError, selected, retry, busy }, set] = useFields<{
    options?: ConsultationMoveOption[]; loadError?: BookingFailure; moveError?: BookingFailure;
    selected?: string; retry: number; busy: boolean;
  }>(() => ({ retry: 0, busy: false }));
  const saving = useRef(false);
  const id = slot.id;
  const refresh = () => { set('options', undefined); set('loadError', undefined); set('selected', undefined); set('retry', (n) => n + 1); };
  useEffect(() => {
    let active = true;
    listMoveOptions(id).then(
      (slots) => { if (active) set('options', slots); },
      (error: unknown) => { if (active) set('loadError', failure(error)); },
    );
    return () => { active = false; };
  }, [id, retry, set]);

  const target = options?.find((option) => option.id === selected);
  const confirm = async () => {
    if (!target || saving.current) return;
    saving.current = true;
    set('busy', true);
    set('moveError', undefined);
    try {
      onMoved(await moveSlot(slot, target));
    } catch (error) {
      const refused = failure(error);
      set('moveError', refused);
      if (refused.status === 409) { refresh(); onChanged(); }
    } finally {
      saving.current = false;
      set('busy', false);
    }
  };

  return <View className="gap-3 border-t border-border pt-4">
    <P className="my-0 font-sans text-sm text-text-muted">{copy.changeTimeHint}</P>
    <LiveStatus>
      <ErrorMessage message={moveError?.status === 409 ? copy.moveConflict : bookingFailureMessage(moveError ?? loadError, language)} />
    </LiveStatus>
    {loadError ? <ActionButton title={copy.retryTimes} look="secondary" onPress={refresh} />
      : !options ? <SessionSkeleton label={copy.loadingTimes} />
      : options.length ? <ChoiceGroup label={copy.timesHeading} value={selected ?? ''}
        options={options.map((item) => ({ value: item.id, label: bookingDisplayTime(item.startsAt, language, formatWhen),
          hint: copy.minutes(Math.round((Date.parse(item.endsAt) - Date.parse(item.startsAt)) / 60_000)) }))}
        onChange={(value) => { if (!saving.current) set('selected', value); }} />
      : <Text className="font-sans text-sm text-text-muted">{copy.noMoveTimes}</Text>}
    <View className="flex-row flex-wrap items-center gap-3">
      {options?.length ? <ActionButton title={copy.confirmMove} disabled={!target || busy} loading={busy} onPress={() => void confirm()} /> : null}
      <ActionButton title={copy.keep} look="secondary" disabled={busy} onPress={onClose} />
    </View>
  </View>;
}

/** A booking, or an advisor's own open slot: when, with whom, and what can be done now. */
function BookingRow({ slot, observedAt, onChanged, onMoved, language }: {
  slot: Slot; observedAt: number; onChanged: () => void; onMoved: (slot: Slot) => void; language: WebLanguage;
}) {
  const copy = bookingCopyFor(language);
  const [{ confirming, busy, error, changing }, set] = useFields<{ confirming: boolean; busy: boolean; error?: BookingFailure; changing: boolean }>(() => ({ confirming: false, busy: false, changing: false }));
  const setConfirming = (value: boolean) => set('confirming', value);
  const setBusy = (value: boolean) => set('busy', value);
  const setError = (value: BookingFailure | undefined) => set('error', value);
  const other = slot.you === 'customer' ? slot.staff : slot.customer;
  const join = consultationJoinState(slot, observedAt);
  const canMove = slot.status === 'booked' && slot.you === 'customer' && Number.isSafeInteger(slot.revision) && Date.parse(slot.startsAt) > observedAt;

  const cancel = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await cancelSlot(slot.id, slot.revision);
      onChanged();
    } catch (caught) {
      const reason = failure(caught);
      setError(reason);
      setBusy(false);
      if (reason.status === 409) { setConfirming(false); onChanged(); }
    }
  };

  return (
    <View role="listitem" className="gap-3 border-t border-border py-4">
      <Text className="font-display text-lg font-semibold tabular-nums text-text">{bookingDisplayTime(slot.startsAt, language, formatWhen)}</Text>
      <Text className="font-sans text-base text-text-muted">{slot.status === 'open' ? copy.openSlotStaff : other ? copy.withPerson(other.name) : ''}</Text>
      {slot.note ? <Text className="font-sans text-base text-text">{slot.note}</Text> : null}
      {slot.customerNote ? <Text className="font-sans text-base text-text">{slot.customerNote}</Text> : null}
      <LiveStatus>
        <ErrorMessage message={bookingFailureMessage(error, language)} />
        {confirming ? <P className="my-0 font-sans text-base text-text">{copy.confirmCancel}</P> : null}
      </LiveStatus>
      <View className="flex-row flex-wrap items-center gap-3">
        {join.kind === 'ready' ? (
          <RouteButton href={`/consultations/${slot.id}/call`} title={copy.join} />
        ) : null}
        {join.kind === 'early' ? <View className="items-start gap-1">
          <Button title={copy.join} variant="outline" size="lg" disabled />
          <Text className="font-sans text-sm text-text-muted">{copy.joinOpensAt(bookingDisplayTime(join.opensAt, language, formatWhen))}</Text>
        </View> : null}
        {canMove && !confirming && !changing ? <Button title={copy.changeTime} variant="outline" size="lg" onPress={() => set('changing', true)} /> : null}
        {changing ? null : confirming ? (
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
      {changing ? <ChangeTime slot={slot} language={language} onClose={() => set('changing', false)} onChanged={onChanged} onMoved={onMoved} /> : null}
    </View>
  );
}

/** A customer picks a topic and books one of the open times. */
function BookPanel({ onBooked, language }: { onBooked: (slot: Slot) => void; language: WebLanguage }) {
  const copy = bookingCopyFor(language);
  const [{ topic, available, retry, busy, error, confirmed }, set] = useFields<{
    topic: Topic;
    available: { topic: Topic; slots?: Slot[]; error?: BookingFailure } | undefined;
    retry: number;
    busy: string | undefined;
    error: BookingFailure | undefined;
    confirmed: Slot | undefined;
  }>(() => ({ topic: 'design', available: undefined, retry: 0, busy: undefined, error: undefined, confirmed: undefined }));
  const booking = useRef(false);
  const current = available?.topic === topic ? available : undefined;
  const slots = current?.slots;
  const refresh = () => { set('available', undefined); set('retry', (n) => n + 1); };

  useEffect(() => {
    let live = true;
    listOpenSlots(topic).then(
      (found) => { if (live) set('available', { topic, slots: found }); },
      (caught: unknown) => { if (live) set('available', { topic, error: failure(caught) }); },
    );
    return () => { live = false; };
  }, [topic, retry, set]);

  const book = async (slot: Slot) => {
    if (booking.current) return;
    booking.current = true;
    set('busy', slot.id);
    set('error', undefined);
    try {
      const booked = await bookSlot(slot.id, undefined, slot.revision);
      set('confirmed', booked);
      onBooked(booked);
      refresh();
    } catch (caught) {
      const conflict = caught instanceof InboxError && caught.status === 409;
      set('error', failure(caught));
      if (conflict) refresh();
    } finally {
      booking.current = false;
      set('busy', undefined);
    }
  };

  return (
    <Section aria-labelledby="consult-book-heading" className="min-w-0 gap-6">
      <View className="gap-2">
        <H2 id="consult-book-heading" className="my-0 font-display text-3xl font-semibold text-text md:text-4xl">{copy.bookHeading}</H2>
        <P className="my-0 font-sans text-base text-text-muted">{copy.bookIntro}</P>
      </View>
      <LiveStatus>
        {confirmed ? (
          <View className="gap-2 border border-border bg-surface-sunken p-4 md:p-5">
            <Text className="font-display text-lg font-semibold text-text">{copy.booked}</Text>
            <Text className="font-sans text-sm text-text">{bookingDisplayTime(confirmed.startsAt, language, formatWhen)}{confirmed.staff ? ` · ${copy.withPerson(confirmed.staff.name)}` : ''}</Text>
            <Text className="font-sans text-sm text-text-muted">{copy.bookedNext}</Text>
          </View>
        ) : null}
        <ErrorMessage message={bookingFailureMessage(error, language)} />
      </LiveStatus>
      {confirmed ? (
        <View className="items-start">
          <ActionButton title={copy.moreTimes} look="secondary" onPress={() => set('confirmed', undefined)} />
        </View>
      ) : (
        <>
          <ChoiceGroup
            label={copy.topicLabel}
            options={[
              { value: 'design', label: copy.topics.design, hint: copy.designHint },
              { value: 'sales', label: copy.topics.sales, hint: copy.salesHint },
            ]}
            value={topic}
            onChange={(value) => {
              if (booking.current || value === topic) return;
              set('error', undefined);
              set('available', undefined);
              set('topic', value as Topic);
            }}
          />
          <View className="min-w-0 gap-3 border-t border-border pt-5">
            <Text className="font-display text-lg font-semibold text-text">{copy.timesHeading}</Text>
            <Text className="font-sans text-sm text-text-muted">{copy.localTimes}</Text>
            {current?.error ? (
              <View className="items-start gap-3">
                <LiveStatus><ErrorMessage message={bookingFailureMessage(current.error, language)} /></LiveStatus>
                <ActionButton title={copy.retryTimes} look="secondary" onPress={refresh} />
              </View>
            ) : !slots ? <SessionSkeleton label={copy.loadingTimes} /> : slots.length === 0 ? (
              <View className="items-start gap-4 border border-border bg-surface-sunken p-4 md:p-5">
                <P className="my-0 font-sans text-base text-text-muted">{copy.noSlots}</P>
                <RouteButton href="/inbox" title={copy.messageAtelier} look="secondary" />
              </View>
            ) : (
              <View role="list" className="border-b border-border">
                {slots.map((slot) => (
                  <View role="listitem" key={slot.id} className="flex-row flex-wrap items-center justify-between gap-3 border-t border-border py-4">
                    <View className="min-w-0 flex-1 gap-1">
                      <Text className="wrap-anywhere font-display text-lg font-semibold tabular-nums text-text">{bookingDisplayTime(slot.startsAt, language, formatWhen)}</Text>
                      <Text className="font-sans text-sm text-text-muted">
                        {copy.minutes(Math.round((Date.parse(slot.endsAt) - Date.parse(slot.startsAt)) / 60000))}
                        {slot.staff ? ` · ${copy.withPerson(slot.staff.name)}` : ''}
                      </Text>
                      {slot.note ? <Text className="font-sans text-sm text-text-muted">{slot.note}</Text> : null}
                    </View>
                    <ActionButton title={busy === slot.id ? copy.booking : copy.book} look="secondary" disabled={busy !== undefined} loading={busy === slot.id} onPress={() => void book(slot)} />
                  </View>
                ))}
              </View>
            )}
          </View>
        </>
      )}
    </Section>
  );
}

function localStart(date:string,time:string):Date|undefined {
  const value=localAppointmentStart(date,time);
  return value&&value.getTime()>Date.now()?value:undefined;
}
function initialOfferDate(){const date=new Date();date.setDate(date.getDate()+1);return calendarDayKey(date);}

/** An advisor offers a time customers can book. */
function OfferPanel({ onOffered, primary, language, standalone = false }: { onOffered: () => void; primary: boolean; language: WebLanguage; standalone?: boolean }) {
  const copy = bookingCopyFor(language);
  const [{ date, time, minutes, note, busy, status }, set] = useFields<{
    date: string;
    time: string;
    minutes: number;
    note: string;
    busy: boolean;
    status: { error?: BookingFailure; done?: boolean; invalid?: boolean };
  }>(() => ({ date: initialOfferDate(), time: '09:00', minutes: 45, note: '', busy: false, status: {} }));
  const setDate = (value: string) => set('date', value);
  const setTime = (value: string) => set('time', value);
  const setNote = (value: string) => set('note', value);

  const offer = async () => {
    if (busy) return;
    const start = localStart(date, time);
    if (!start) return set('status', { invalid: true });
    set('busy', true);
    set('status', {});
    try {
      await offerSlot({ startsAt: start.toISOString(), endsAt: new Date(start.getTime() + minutes * 60_000).toISOString(), note: note.trim() || undefined });
      set('status', { done: true });
      setDate(initialOfferDate());
      setTime('09:00');
      setNote('');
      onOffered();
    } catch (caught) {
      set('status', { error: failure(caught) });
    } finally {
      set('busy', false);
    }
  };

  return (
    <Section aria-labelledby="consult-offer-heading" className={standalone ? "min-w-0 gap-4" : "gap-4 border-t border-border pt-8"}>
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
        <ErrorMessage message={status.invalid ? copy.invalidTime : bookingFailureMessage(status.error, language)} />
        {status.done ? <Text className="font-sans text-base font-semibold text-text">{copy.offered}</Text> : null}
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
export function ConsultationsScreen({ language = 'en', storefront = false }: { language?: WebLanguage; storefront?: boolean } = {}) {
  const session = useInboxSession();
  // Keep private results, selected dates and in-flight callbacks with their
  // original session, even when both accounts are signed in as customers.
  const scope = session.userId === undefined ? 'signed-out' : 'account:' + session.userId;
  return <ConsultationsSession key={scope} session={session} language={language} storefront={storefront} />;
}

function ConsultationsSession({ session: { signedIn, pending, role }, language, storefront }: {
  session: ReturnType<typeof useInboxSession>; language: WebLanguage; storefront: boolean;
}) {
  const copy = bookingCopyFor(language);
  const storefrontTitle = storefront ? copy.book : copy.title;
  const [{ bookings, error, selectedDay, movedTime }, set] = useFields<{
    bookings?: { slots: Slot[]; observedAt: number }; error?: BookingFailure; selectedDay?: string; movedTime?: string;
  }>(() => ({}));
  const bookingRevision = useRef(0);
  const mine = bookings?.slots;
  const firstBooking = mine?.[0];
  const calendarEntries = appointmentCounts(mine ?? []);
  const visibleSlots = selectedDay === undefined ? (mine ?? []) : appointmentsOnDay(mine ?? [], selectedDay);

  const load = useCallback(async () => {
    const revision = ++bookingRevision.current;
    try {
      const slots = await listMySlots();
      if (revision !== bookingRevision.current) return;
      set('bookings', { slots, observedAt: Date.now() });
      set('error', undefined);
    } catch (caught) {
      if (revision === bookingRevision.current) set('error', failure(caught));
    }
  }, [set]);

  useEffect(() => {
    if (!signedIn) {
      set('bookings', undefined);
      set('error', undefined);
      set('selectedDay', undefined);
      set('movedTime', undefined);
      return;
    }
    void load();
    // Join opens ten minutes before the start; refresh without a page reload.
    const timer = setInterval(() => void load(), 60_000);
    return () => {
      bookingRevision.current++;
      clearInterval(timer);
    };
  }, [signedIn, load, set]);

  const confirmBooking = (slot: Slot, previousId?: string) => {
    bookingRevision.current++;
    set('error', undefined);
    set('selectedDay', undefined);
    set('movedTime', previousId ? slot.startsAt : undefined);
    set('bookings', (previous) => ({
      slots: replaceConsultation(previous?.slots ?? [], slot, previousId),
      observedAt: Date.now(),
    }));
  };

  const advisor = isAdvisor(role);
  const upcoming = (
    <Section aria-labelledby="consult-mine-heading" className={advisor ? "min-w-0 gap-4" : "min-w-0 gap-4 border border-border bg-surface-raised p-5 md:p-8 lg:flex-[2]"}>
      <H2 id="consult-mine-heading" className="my-0 font-display text-2xl font-semibold text-text">
        {copy.mineHeading}
      </H2>
      <LiveStatus>
        <ErrorMessage message={bookingFailureMessage(error, language)} />
        {movedTime ? <Text className="font-sans text-base text-text">{copy.moved(bookingDisplayTime(movedTime, language, formatWhen))}</Text> : null}
      </LiveStatus>
      {error ? <ActionButton title={copy.retryMine} look="secondary" onPress={() => void load()} /> : null}
      {mine === undefined && error === undefined ? <SessionSkeleton label={copy.loading} /> : null}
      <View role="list">
        {bookings ? visibleSlots.map((slot) => (
          <BookingRow language={language} key={slot.id} slot={slot} observedAt={bookings.observedAt} onChanged={() => void load()}
            onMoved={(saved) => confirmBooking(saved, slot.id)} />
        )) : null}
      </View>
      {firstBooking ? (
        <View className="gap-3">
          <CalendarMonthGrid value={selectedDay ?? calendarDayKey(new Date(firstBooking.startsAt))} onChange={(day) => set('selectedDay', day)} eventCounts={calendarEntries} allowReselect label={copy.calendarHeading} localization={copy.calendar} />
          <Button title={copy.allUpcoming} variant="ghost" size="lg" onPress={() => set('selectedDay', undefined)} />
          {selectedDay !== undefined && visibleSlots.length === 0 ? <P className="my-0 font-sans text-base text-text-muted">{copy.noAppointmentsOnDay}</P> : null}
        </View>
      ) : null}
      {mine !== undefined && mine.length === 0 ? (
        <View className="gap-2 border-t border-border pt-4">
          <Text className="font-display text-lg font-semibold text-text">{copy.mineEmpty}</Text>
          <P className="my-0 font-sans text-sm text-text-muted">{copy.mineEmptyBody}</P>
        </View>
      ) : null}
    </Section>
  );

  if (advisor && signedIn && !pending) {
    const primary = !mine?.some((slot) => slot.status === 'booked' && slot.canJoin);
    return (
      <StaffConsultationsLayout
        title={copy.title}
        upcoming={upcoming}
        offer={<OfferPanel language={language} primary={primary} standalone={storefront} onOffered={() => void load()} />}
      />
    );
  }

  return (
    <StorefrontSectionPage title={storefrontTitle} wide>
      <View className="gap-6 overflow-hidden border border-border bg-surface-raised md:min-h-52 md:flex-row md:items-stretch md:gap-0">
        <View className="justify-center gap-3 px-5 pt-6 md:w-5/12 md:px-8 md:py-7">
          <Text className="font-sans text-xs font-semibold tracking-[0.16em] text-text-muted">{copy.sectionLabel}</Text>
          <P className="my-0 font-display text-2xl font-semibold leading-tight text-text md:text-3xl">{copy.intro}</P>
        </View>
        <View className="relative h-36 overflow-hidden bg-surface-sunken md:h-auto md:flex-1">
          <StorefrontSectionPhoto asset="heroes/showroom-hero" priority rounded={false} className="absolute inset-0" sizes="(min-width: 48rem) 55vw, 100vw" />
        </View>
      </View>
      {pending ? <SessionSkeleton label={copy.loading} /> : !signedIn ? (
        <View className="border border-border bg-surface-raised p-5 md:max-w-content-measure md:p-8">
          <SignedOutNotice id="consult-signed-out" href={AUTH_SCREENS.signIn + '?from=consultations'} heading={copy.signedOutHeading} action={copy.signIn} />
        </View>
      ) : (
        <View className="min-w-0 gap-6 lg:flex-row lg:items-start lg:gap-8">
          {role === 'customer' ? (
            <View className="min-w-0 border border-border bg-surface-raised p-5 md:p-8 lg:flex-[3]">
              <BookPanel language={language} onBooked={confirmBooking} />
            </View>
          ) : null}
          {upcoming}
        </View>
      )}
    </StorefrontSectionPage>
  );
}
