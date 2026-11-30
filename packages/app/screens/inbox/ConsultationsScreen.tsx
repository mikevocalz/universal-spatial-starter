'use client';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'solito/link';
import { ErrorMessage, TextField } from '@acme/ui';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { consultationsCopy as copy } from '../../copy/consultations';
import { bookSlot, cancelSlot, InboxError, listMySlots, listOpenSlots, offerSlot } from '../../inbox/api';
import type { Slot, Topic } from '../../inbox/types';
import { ActionButton, LiveStatus, SessionSkeleton } from '../account/parts';
import { ChoiceChip, ChoiceGroup, formatWhen, InboxPage, isAdvisor, SignedOutNotice, useInboxSession } from './parts';

const message = (error: unknown) => (error instanceof InboxError ? error.message : String(error));
const JOIN_EARLY_MS = 10 * 60_000;

/** A booking, or an advisor's own open slot: when, with whom, and what can be done now. */
function BookingRow({ slot, onChanged }: { slot: Slot; onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const other = slot.you === 'customer' ? slot.staff : slot.customer;
  const opensAt = new Date(new Date(slot.startsAt).getTime() - JOIN_EARLY_MS).toISOString();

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
    <View role="listitem" className="gap-3 border-b border-border py-4">
      <Text className="font-display text-lg font-semibold tabular-nums text-text">{formatWhen(slot.startsAt)}</Text>
      <Text className="font-sans text-base text-text-muted">{slot.status === 'open' ? copy.openSlotStaff : other ? copy.withPerson(other.name) : ''}</Text>
      {slot.note ? <Text className="font-sans text-base text-text">{slot.note}</Text> : null}
      {slot.customerNote ? <Text className="font-sans text-base text-text">{slot.customerNote}</Text> : null}
      <LiveStatus>
        <ErrorMessage message={error} />
        {confirming ? <P className="my-0 font-sans text-base text-text">{copy.confirmCancel}</P> : null}
      </LiveStatus>
      <View className="flex-row flex-wrap items-center gap-3">
        {slot.status === 'booked' && slot.canJoin ? (
          <Link href={`/consultations/${slot.id}/call`}>
            <View className="min-h-12 items-center justify-center bg-cta px-7 in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
              <Text className="font-sans text-base font-semibold text-on-cta">{copy.join}</Text>
            </View>
          </Link>
        ) : null}
        {slot.status === 'booked' && !slot.canJoin ? <Text className="font-sans text-sm text-text-muted">{copy.joinOpensAt(formatWhen(opensAt))}</Text> : null}
        {confirming ? (
          <>
            <ActionButton title={busy ? copy.cancelling : copy.cancel} loading={busy} onPress={() => void cancel()} />
            <ActionButton title={copy.keep} look="secondary" onPress={() => setConfirming(false)} />
          </>
        ) : (
          <ActionButton title={copy.cancel} look="secondary" onPress={() => setConfirming(true)} />
        )}
        {slot.conversationId ? (
          <Link href={`/inbox/${slot.conversationId}`}>
            <View className="min-h-11 justify-center in-focus-visible:outline-2 in-focus-visible:outline-focus">
              <Text className="font-sans text-base font-semibold text-text underline">{copy.openThread}</Text>
            </View>
          </Link>
        ) : null}
      </View>
    </View>
  );
}

/** A customer picks a topic and books one of the open times. */
function BookPanel({ onBooked }: { onBooked: () => void }) {
  const [topic, setTopic] = useState<Topic>('design');
  // Keyed by topic, so switching topics shows the skeleton until the new list arrives.
  const [loaded, setLoaded] = useState<{ topic: Topic; slots: Slot[] } | undefined>();
  const slots = loaded?.topic === topic ? loaded.slots : undefined;
  const [busy, setBusy] = useState<string | undefined>();
  const [status, setStatus] = useState<{ error?: string; done?: string }>({});

  const load = useCallback(async () => {
    try {
      setLoaded({ topic, slots: await listOpenSlots(topic) });
    } catch (caught) {
      setStatus({ error: message(caught) });
    }
  }, [topic]);

  useEffect(() => {
    let live = true;
    listOpenSlots(topic)
      .then((found) => {
        if (live) setLoaded({ topic, slots: found });
      })
      .catch((caught: unknown) => {
        if (live) setStatus({ error: message(caught) });
      });
    return () => {
      live = false;
    };
  }, [topic]);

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
      <ChoiceGroup label={copy.topicLabel}>
        {(['design', 'sales'] as const).map((value) => (
          <ChoiceChip key={value} label={copy.topics[value]} selected={topic === value} onPress={() => setTopic(value)} />
        ))}
      </ChoiceGroup>
      <LiveStatus>
        <ErrorMessage message={status.error} />
        {status.done ? <Text className="font-sans text-base font-semibold text-text">{status.done}</Text> : null}
      </LiveStatus>
      {slots === undefined ? <SessionSkeleton label={copy.loading} /> : null}
      {slots !== undefined && slots.length === 0 ? <P className="my-0 font-sans text-base text-text-muted">{copy.noSlots}</P> : null}
      <View role="list" className="border-t border-border">
        {(slots ?? []).map((slot) => (
          <View role="listitem" key={slot.id} className="flex-row flex-wrap items-center justify-between gap-3 border-b border-border py-3">
            <View className="min-w-0 flex-1 gap-0.5">
              <Text className="font-display text-lg font-semibold tabular-nums text-text">{formatWhen(slot.startsAt)}</Text>
              {slot.staff ? <Text className="font-sans text-sm text-text-muted">{copy.withPerson(slot.staff.name)}</Text> : null}
            </View>
            <ActionButton title={busy === slot.id ? copy.booking : copy.book} loading={busy === slot.id} onPress={() => void book(slot)} />
          </View>
        ))}
      </View>
    </Section>
  );
}

/** Parses "2026-12-04" and "14:30" as the reader's local time. */
function localStart(date: string, time: string): Date | undefined {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!d || !t) return undefined;
  const value = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
  return Number.isNaN(value.getTime()) || value.getTime() <= Date.now() ? undefined : value;
}

/** An advisor offers a time customers can book. */
function OfferPanel({ onOffered }: { onOffered: () => void }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [minutes, setMinutes] = useState<number>(45);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ error?: string; done?: string }>({});

  const offer = async () => {
    if (busy) return;
    const start = localStart(date, time);
    if (!start) return setStatus({ error: copy.invalidTime });
    setBusy(true);
    setStatus({});
    try {
      await offerSlot({ startsAt: start.toISOString(), endsAt: new Date(start.getTime() + minutes * 60_000).toISOString(), note: note.trim() || undefined });
      setStatus({ done: copy.offered });
      setDate('');
      setTime('');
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
          <TextField surface="raised" label={copy.dateLabel} value={date} onChangeText={setDate} autoCapitalize="none" />
        </View>
        <View className="md:flex-1">
          <TextField surface="raised" label={copy.timeLabel} value={time} onChangeText={setTime} autoCapitalize="none" />
        </View>
      </View>
      <ChoiceGroup label={copy.durationLabel}>
        {copy.durations.map((value) => (
          <ChoiceChip key={value} label={copy.minutes(value)} selected={minutes === value} onPress={() => setMinutes(value)} />
        ))}
      </ChoiceGroup>
      <TextField surface="raised" label={copy.noteLabel} value={note} onChangeText={setNote} maxLength={240} />
      <LiveStatus>
        <ErrorMessage message={status.error} />
        {status.done ? <Text className="font-sans text-base font-semibold text-text">{status.done}</Text> : null}
      </LiveStatus>
      <ActionButton title={busy ? copy.offering : copy.offer} loading={busy} onPress={() => void offer()} />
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
  const [mine, setMine] = useState<Slot[] | undefined>();
  const [error, setError] = useState<string | undefined>();

  const load = useCallback(async () => {
    try {
      setMine(await listMySlots());
      setError(undefined);
    } catch (caught) {
      setError(message(caught));
    }
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    const read = () =>
      listMySlots()
        .then((slots) => {
          if (!live) return;
          setMine(slots);
          setError(undefined);
        })
        .catch((caught: unknown) => {
          if (live) setError(message(caught));
        });
    void read();
    // Join opens ten minutes before the start; re-read so the button appears without a reload.
    const timer = setInterval(() => void read(), 60_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [signedIn]);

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
        <SignedOutNotice id="consult-signed-out" heading={copy.signedOutHeading} body={copy.intro} action={copy.signIn} />
      </InboxPage>
    );
  }

  return (
    <InboxPage title={copy.title}>
      <P className="my-0 font-sans text-lg text-text-muted">{copy.intro}</P>
      <Section aria-labelledby="consult-mine-heading" className="gap-2 border-t border-border pt-8">
        <H2 id="consult-mine-heading" className="my-0 font-display text-2xl font-semibold text-text">
          {copy.mineHeading}
        </H2>
        <LiveStatus>
          <ErrorMessage message={error} />
        </LiveStatus>
        {mine === undefined && error === undefined ? <SessionSkeleton label={copy.loading} /> : null}
        {mine !== undefined && mine.length === 0 ? <P className="my-0 font-sans text-base text-text-muted">{copy.mineEmpty}</P> : null}
        <View role="list">
          {(mine ?? []).map((slot) => (
            <BookingRow key={slot.id} slot={slot} onChanged={() => void load()} />
          ))}
        </View>
      </Section>
      {role === 'customer' ? <BookPanel onBooked={() => void load()} /> : null}
      {isAdvisor(role) ? <OfferPanel onOffered={() => void load()} /> : null}
    </InboxPage>
  );
}
