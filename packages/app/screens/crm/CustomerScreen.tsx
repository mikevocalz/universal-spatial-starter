'use client';
import { useEffect } from 'react';
import { Banner, ErrorMessage, Select, Textarea } from '@acme/ui';
import { DescriptionDetails, DescriptionList, DescriptionTerm } from '@acme/ui/html';
import { H2, Section, Text, View } from '@acme/ui/tw';
import { CONSENT_LABELS, crmCopy, NOTE_KIND_LABELS, SEGMENT_LABELS } from '../../copy/crm';
import { addCustomerNote, fetchCustomer } from '../../crm/api';
import { optedIn } from '../../crm/model';
import { MAX_NOTE_LENGTH, NOTE_KINDS, type CommerceHistory, type CustomerRecord, type NoteKind } from '../../crm/types';
import { InboxError } from '../../inbox/api';
import { ActionButton, LiveStatus, SessionSkeleton, TextLink } from '../account/parts';
import { formatMoney, formatWhen } from '../inbox/parts';
import { useFields } from '../inbox/local-state';
import { CrmGate } from './CrmGate';
import { HistoryRow, Muted, RecordSection, words } from './parts';

type Load = { kind: 'loading' } | { kind: 'missing' } | { kind: 'failed'; message: string } | { kind: 'ready'; record: CustomerRecord };

const when = (iso: string | null) => (iso ? formatWhen(iso) : '');
const money = (amount: number | null, currency: string) => (amount === null || currency === '' ? '' : formatMoney(amount, currency));

function Profile({ record }: { record: CustomerRecord }) {
  const { customer } = record;
  const consent = optedIn(customer.consent).map((channel) => CONSENT_LABELS[channel]);
  const place = [customer.location.city, customer.location.region, customer.location.country].filter(Boolean).join(', ');
  const rows: [string, string][] = [
    [crmCopy.email, customer.email],
    [crmCopy.advisor, customer.advisor?.name ?? crmCopy.unassigned],
    [crmCopy.segments, customer.segments.map((s) => SEGMENT_LABELS[s]).join(', ') || crmCopy.noSegments],
    [crmCopy.consent, consent.join(', ') || crmCopy.noConsent],
    [crmCopy.location, [place, customer.location.timeZone].filter(Boolean).join(' · ') || crmCopy.notGiven],
  ];
  return (
    <RecordSection id="crm-profile" heading={crmCopy.profileHeading}>
      <DescriptionList className="gap-2">
        {rows.map(([term, value]) => (
          <View key={term} className="flex-row flex-wrap gap-x-4">
            <DescriptionTerm className="min-w-36 font-sans text-sm text-text-muted">{term}</DescriptionTerm>
            <DescriptionDetails className="font-sans text-base text-text">{value}</DescriptionDetails>
          </View>
        ))}
      </DescriptionList>
      <Muted>{crmCopy.consentNote}</Muted>
    </RecordSection>
  );
}

function Commerce({ commerce }: { commerce: CommerceHistory }) {
  return (
    <RecordSection id="crm-orders" heading={crmCopy.ordersHeading}>
      {commerce.state === 'not_configured' ? (
        <Muted>{crmCopy.notConfigured}</Muted>
      ) : commerce.state === 'not_linked' ? (
        <Muted>{crmCopy.notLinkedBody}</Muted>
      ) : commerce.state === 'unavailable' ? (
        <Banner tone="danger" title={crmCopy.ordersUnavailable(commerce.message)} />
      ) : commerce.orders.length === 0 ? (
        <Muted>{crmCopy.noOrders}</Muted>
      ) : (
        <View role="list">
          {commerce.orders.map((order) => (
            <HistoryRow
              key={order.id}
              title={crmCopy.order(order.displayId, order.id)}
              detail={[words(order.status), words(order.fulfillmentStatus), when(order.createdAt)].filter(Boolean).join(' · ')}
              meta={money(order.total, order.currencyCode)}
            />
          ))}
          {commerce.returns.map((ret) => (
            <HistoryRow key={ret.id} title={crmCopy.returnLine(ret.displayId, ret.id)} detail={[words(ret.status), when(ret.createdAt)].filter(Boolean).join(' · ')} />
          ))}
          {commerce.hasMoreOrders ? <Muted>{crmCopy.latestOnly('orders')}</Muted> : null}
        </View>
      )}
    </RecordSection>
  );
}

function History({ record }: { record: CustomerRecord }) {
  const { quotes, appointments, conversations } = record;
  return (
    <>
      <RecordSection id="crm-quotes" heading={crmCopy.quotesHeading}>
        {quotes.items.length === 0 ? (
          <Muted>{crmCopy.noQuotes}</Muted>
        ) : (
          <View role="list">
            {quotes.items.map((quote) => (
              <HistoryRow key={quote.id} title={quote.title} detail={[words(quote.status), quote.staff?.name, when(quote.createdAt)].filter(Boolean).join(' · ')} meta={money(quote.total, quote.currencyCode)} />
            ))}
          </View>
        )}
        {quotes.hasMore ? <Muted>{crmCopy.latestOnly('quotes')}</Muted> : null}
      </RecordSection>
      <RecordSection id="crm-appointments" heading={crmCopy.appointmentsHeading}>
        {appointments.items.length === 0 ? (
          <Muted>{crmCopy.noAppointments}</Muted>
        ) : (
          <View role="list">
            {appointments.items.map((slot) => (
              <HistoryRow key={slot.id} title={when(slot.startsAt)} detail={[words(slot.status), slot.staff?.name].filter(Boolean).join(' · ')} />
            ))}
          </View>
        )}
        {appointments.hasMore ? <Muted>{crmCopy.latestOnly('appointments')}</Muted> : null}
      </RecordSection>
      <RecordSection id="crm-conversations" heading={crmCopy.conversationsHeading}>
        {conversations.items.length === 0 ? (
          <Muted>{crmCopy.noConversations}</Muted>
        ) : (
          <View role="list">
            {conversations.items.map((thread) => (
              <HistoryRow key={thread.id} title={thread.subject} detail={[words(thread.status), thread.staff?.name ?? crmCopy.unassigned].join(' · ')} meta={when(thread.lastMessageAt ?? thread.createdAt)} />
            ))}
          </View>
        )}
        {conversations.hasMore ? <Muted>{crmCopy.latestOnly('conversations')}</Muted> : null}
      </RecordSection>
    </>
  );
}

function Activity({ entries }: { entries: CustomerRecord['activity'] }) {
  return (
    <RecordSection id="crm-activity" heading={crmCopy.activityHeading}>
      {entries.length === 0 ? (
        <Muted>{crmCopy.noActivity}</Muted>
      ) : (
        <View role="list">
          {entries.map((entry) => (
            <HistoryRow key={`${entry.kind}:${entry.id}`} title={entry.label} detail={when(entry.at)} />
          ))}
        </View>
      )}
    </RecordSection>
  );
}

type NoteFields = { kind: NoteKind; body: string; busy: boolean; problem: string | undefined; status: string | undefined };

function Notes({ id, record, onAdded }: { id: string; record: CustomerRecord; onAdded: () => void }) {
  const [{ kind, body, busy, problem, status }, set] = useFields<NoteFields>(() => ({ kind: 'note', body: '', busy: false, problem: undefined, status: undefined }));
  const submit = async () => {
    if (busy) return;
    if (body.trim() === '') {
      set('problem', crmCopy.noteRequired);
      return;
    }
    set('busy', true);
    set('problem', undefined);
    set('status', undefined);
    try {
      await addCustomerNote(id, kind, body.trim());
      set('body', '');
      set('status', crmCopy.noteAdded);
      onAdded();
    } catch (error) {
      set('problem', crmCopy.noteFailed(error instanceof InboxError ? error.message : crmCopy.loadFailed));
    } finally {
      set('busy', false);
    }
  };
  return (
    <RecordSection id="crm-notes" heading={crmCopy.notesHeading}>
      {record.notes.items.length === 0 ? (
        <Muted>{crmCopy.noNotes}</Muted>
      ) : (
        <View role="list">
          {record.notes.items.map((note) => (
            <View key={note.id} role="listitem" className="gap-1 border-b border-border py-3">
              <Text className="font-sans text-sm text-text-muted">
                {[NOTE_KIND_LABELS[note.kind], note.author?.name ?? crmCopy.formerStaff, when(note.createdAt)].filter(Boolean).join(' · ')}
              </Text>
              <Text selectable className="font-sans text-base text-text">
                {note.body}
              </Text>
            </View>
          ))}
        </View>
      )}
      {record.permissions.canAddNote ? (
        <View className="gap-4 pt-2">
          <Select label={crmCopy.noteKindLabel} value={kind} onValueChange={(value: string) => set('kind', NOTE_KINDS.find((k) => k === value) ?? 'note')} options={NOTE_KINDS.map((value) => ({ value, label: NOTE_KIND_LABELS[value] }))} />
          <Textarea label={crmCopy.noteLabel} hint={crmCopy.noteHint} value={body} onChangeText={(value) => set('body', value)} maxLength={MAX_NOTE_LENGTH} numberOfLines={4} />
          <LiveStatus>
            <ErrorMessage message={problem} />
            {status ? <Text className="font-sans text-sm text-text-muted">{status}</Text> : null}
          </LiveStatus>
          <View className="self-start">
            <ActionButton title={busy ? crmCopy.adding : crmCopy.addNote} loading={busy} onPress={() => void submit()} />
          </View>
        </View>
      ) : null}
    </RecordSection>
  );
}

function Record({ id }: { id: string }) {
  const [{ load, attempt }, set] = useFields<{ load: Load; attempt: number }>(() => ({ load: { kind: 'loading' }, attempt: 0 }));
  useEffect(() => {
    let live = true;
    fetchCustomer(id)
      .then((record) => live && set('load', { kind: 'ready', record }))
      .catch((error: unknown) => {
        if (!live) return;
        // 404: outside this staff member's scope, or gone. Both read the same, so scope is not disclosed.
        if (error instanceof InboxError && error.status === 404) set('load', { kind: 'missing' });
        else set('load', { kind: 'failed', message: error instanceof InboxError && error.status !== 0 ? error.message : crmCopy.loadFailed });
      });
    return () => {
      live = false;
    };
  }, [id, attempt, set]);
  const reload = () => set('attempt', (n) => n + 1);

  if (load.kind === 'loading') return <SessionSkeleton label={crmCopy.loadingOne} />;
  if (load.kind === 'missing') {
    return (
      <Section aria-labelledby="crm-missing-heading" className="gap-3">
        <H2 id="crm-missing-heading" className="my-0 font-display text-2xl font-semibold text-text">
          {crmCopy.notFoundHeading}
        </H2>
        <Muted>{crmCopy.notFoundBody}</Muted>
        <TextLink href="/customers">{crmCopy.backToList}</TextLink>
      </Section>
    );
  }
  if (load.kind === 'failed') return <Banner tone="danger" live="alert" title={load.message} action={<ActionButton title={crmCopy.retry} onPress={reload} />} />;
  const { record } = load;
  return (
    <>
      <H2 className="my-0 font-display text-3xl font-semibold text-text">{record.customer.name || record.customer.email}</H2>
      <Profile record={record} />
      <Commerce commerce={record.commerce} />
      <History record={record} />
      <Activity entries={record.activity} />
      <Notes id={id} record={record} onAdded={reload} />
    </>
  );
}

/**
 * Staff: one customer's record from `GET /payload-api/users/:id/crm`, which
 * reads orders and returns from Medusa with the server's key. A customer
 * outside the caller's scope answers 404 and reads as "not available".
 */
export function CustomerScreen({ id }: { id: string }) {
  return (
    <CrmGate title={crmCopy.detailTitle} loading={crmCopy.loadingOne}>
      <Record id={id} />
    </CrmGate>
  );
}
