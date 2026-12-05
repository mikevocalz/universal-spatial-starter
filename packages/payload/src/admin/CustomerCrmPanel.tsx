'use client';
// The customer record's CRM panel (Users.ts, the `crmPanel` ui field, shown on
// customer rows only). Everything comes from this Payload server's
// `GET /users/:id/crm` (crm/endpoints.ts), which scopes the read to the
// signed-in staff member and asks Medusa for orders and returns with the
// server's key; the browser never talks to Medusa. Order totals are Medusa's,
// read live and never stored here.
//
// Changes go through `PATCH /users/:id/crm` (segments, advisor) and
// `POST /users/:id/crm/notes`; the controls appear only when the answer's
// `permissions` allow them, and the server checks again.
import { useConfig, useDocumentInfo } from '@payloadcms/ui';
import { useCallback, useEffect, useId, useState } from 'react';
import { DataTable, type ColumnDef } from '@acme/ui/admin/table';
import { Button, Checkbox, Select, Textarea } from '@acme/ui/admin/form-controls';
import { Fieldset, Heading, Legend, Link, List, ListItem, Paragraph, Section, Text, View } from '@acme/ui/html/host';
import type { CrmAppointmentView, CrmConversationView, CrmProfileResponse, CrmQuoteView } from '../crm/endpoints.ts';
import type { CrmOrder, CrmReturn } from '../crm/medusa-history.ts';
import { CUSTOMER_SEGMENTS, MAX_NOTE_LENGTH, NOTE_KINDS, SEGMENT_LABELS, type CustomerSegment, type NoteKind } from '../crm/vocabulary.ts';

type Load = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'done'; data: CrmProfileResponse };
type Saving = 'segments' | 'advisor' | 'note' | null;

const NOTE_KIND_LABELS: Record<NoteKind, string> = { note: 'Note', call: 'Call', email: 'Email', visit: 'Visit' };
const CONSENT_LABELS = { email: 'Email', sms: 'SMS', push: 'Push' } as const;

function when(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function money(amount: number | null, currency: string): string {
  if (amount === null) return '—';
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency.toUpperCase() }).format(amount);
  } catch {
    return `${amount} ${currency.toUpperCase()}`;
  }
}

const words = (value: string | null | undefined) => (value ? value.replace(/_/g, ' ') : '—');
const number = (displayId: number | null, id: string) => (displayId === null ? id : `#${displayId}`);

const orderColumns: ColumnDef<CrmOrder>[] = [
  {
    id: 'order',
    header: 'Order',
    cell: ({ row }) => {
      const { adminUrl, displayId, id } = row.original;
      const label = number(displayId, id);
      return adminUrl
        ? <Link href={adminUrl} aria-label={`Open order ${label} in Medusa Admin (opens in a new tab)`} target="_blank" rel="noopener noreferrer">{label}</Link>
        : label;
    },
  },
  { id: 'placed', header: 'Placed', cell: ({ row }) => when(row.original.createdAt) },
  { id: 'status', header: 'Status', cell: ({ row }) => words(row.original.status) },
  { id: 'payment', header: 'Payment', cell: ({ row }) => words(row.original.paymentStatus), meta: { priority: 2 } },
  { id: 'fulfilment', header: 'Fulfilment', cell: ({ row }) => words(row.original.fulfillmentStatus), meta: { priority: 3 } },
  { id: 'total', header: 'Total', cell: ({ row }) => money(row.original.total, row.original.currencyCode), meta: { align: 'end' } },
];

const returnColumns: ColumnDef<CrmReturn>[] = [
  { id: 'return', header: 'Return', cell: ({ row }) => number(row.original.displayId, row.original.id) },
  { id: 'requested', header: 'Requested', cell: ({ row }) => when(row.original.createdAt) },
  { id: 'status', header: 'Status', cell: ({ row }) => words(row.original.status) },
  { id: 'received', header: 'Received', cell: ({ row }) => when(row.original.receivedAt), meta: { priority: 2 } },
];

const quoteColumns: ColumnDef<CrmQuoteView>[] = [
  { accessorKey: 'title', header: 'Quote' },
  { id: 'status', header: 'Status', cell: ({ row }) => words(row.original.status) },
  { id: 'total', header: 'Total', cell: ({ row }) => money(row.original.total, row.original.currencyCode || 'usd'), meta: { align: 'end' } },
  { id: 'advisor', header: 'Advisor', cell: ({ row }) => row.original.staff?.name ?? '—', meta: { priority: 2 } },
  { id: 'created', header: 'Created', cell: ({ row }) => when(row.original.createdAt), meta: { priority: 3 } },
];

const appointmentColumns: ColumnDef<CrmAppointmentView>[] = [
  { id: 'starts', header: 'Starts', cell: ({ row }) => when(row.original.startsAt) },
  { id: 'status', header: 'Status', cell: ({ row }) => words(row.original.status) },
  { id: 'with', header: 'With', cell: ({ row }) => row.original.staff?.name ?? '—' },
];

const conversationColumns: ColumnDef<CrmConversationView>[] = [
  { accessorKey: 'subject', header: 'Subject' },
  { id: 'status', header: 'Status', cell: ({ row }) => words(row.original.status) },
  { id: 'advisor', header: 'Advisor', cell: ({ row }) => row.original.staff?.name ?? 'Unassigned', meta: { priority: 2 } },
  { id: 'last', header: 'Last message', cell: ({ row }) => when(row.original.lastMessageAt ?? row.original.createdAt), meta: { priority: 3 } },
];

function More({ shown, what }: { shown: boolean; what: string }) {
  return shown ? <Paragraph className="acme-muted">Showing the latest 20 {what}.</Paragraph> : null;
}

function Commerce({ commerce }: { commerce: CrmProfileResponse['commerce'] }) {
  switch (commerce.state) {
    case 'not_configured':
      return <Paragraph className="acme-muted">Medusa isn&apos;t connected to this admin, so orders and returns can&apos;t be shown.</Paragraph>;
    case 'not_linked':
      return <Paragraph className="acme-muted">No store account is linked to this customer yet. It links the first time they sign in to the shop.</Paragraph>;
    case 'unavailable':
      return (
        <Paragraph className="acme-warning" role="alert">
          Couldn&apos;t load orders: {commerce.message} Try again in a minute.
        </Paragraph>
      );
    case 'ok':
      return (
        <>
          <DataTable caption="Orders" showCaption data={commerce.orders} columns={orderColumns} getRowId={(o) => o.id} emptyText="No orders yet." />
          <More shown={commerce.hasMoreOrders} what="orders" />
          <DataTable caption="Returns" showCaption data={commerce.returns} columns={returnColumns} getRowId={(r) => r.id} emptyText="No returns." />
        </>
      );
  }
}

export function CustomerCrmPanel() {
  const { id } = useDocumentInfo();
  return id === undefined ? null : <CustomerCrmRecord key={String(id)} id={String(id)} />;
}

function CustomerCrmRecord({ id }: { id: string }) {
  const { config } = useConfig();
  const base = `${config.serverURL ?? ''}${config.routes.api}/users/${encodeURIComponent(String(id))}/crm`;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [saving, setSaving] = useState<Saving>(null);
  const [notice, setNotice] = useState<{ tone: 'status' | 'alert'; text: string } | null>(null);
  const [segments, setSegments] = useState<CustomerSegment[]>([]);
  const [advisor, setAdvisor] = useState('');
  const [noteKind, setNoteKind] = useState<NoteKind>('note');
  const [noteBody, setNoteBody] = useState('');
  const headingId = useId();

  const read = useCallback(async (): Promise<Load> => {
    try {
      const response = await fetch(base, { credentials: 'include' });
      const body = (await response.json().catch(() => ({}))) as CrmProfileResponse & { message?: string; errors?: { message?: string }[] };
      if (response.status === 404) return { kind: 'error', message: 'this customer isn’t assigned to you, or no longer exists.' };
      if (!response.ok) throw new Error(body.message ?? body.errors?.[0]?.message ?? `Payload answered ${response.status}.`);
      return { kind: 'done', data: body };
    } catch (error) {
      return { kind: 'error', message: error instanceof Error ? error.message : 'something went wrong.' };
    }
  }, [base]);

  const apply = useCallback((next: Load) => {
    setLoad(next);
    if (next.kind === 'done') {
      setSegments(next.data.customer.segments);
      setAdvisor(next.data.customer.advisor?.id ?? '');
    }
  }, []);

  useEffect(() => {
    let current = true;
    void read().then((next) => current && apply(next));
    return () => {
      current = false;
    };
  }, [apply, id, read]);

  const send = async (what: Exclude<Saving, null>, path: string, method: 'PATCH' | 'POST', body: unknown, done: string): Promise<boolean> => {
    setSaving(what);
    setNotice(null);
    try {
      const response = await fetch(`${base}${path}`, { method, credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const answer = (await response.json().catch(() => ({}))) as { message?: string; errors?: { message?: string }[] };
      if (!response.ok) throw new Error(answer.message ?? answer.errors?.[0]?.message ?? `Payload answered ${response.status}.`);
      apply(await read());
      setNotice({ tone: 'status', text: done });
      return true;
    } catch (error) {
      setNotice({ tone: 'alert', text: `Not saved: ${error instanceof Error ? error.message : 'something went wrong.'}` });
      return false;
    } finally {
      setSaving(null);
    }
  };

  return (
    <Section className="acme-admin acme-panel" aria-labelledby={headingId} aria-busy={load.kind === 'loading'}>
      <Heading level={2} id={headingId} className="acme-title">
        Customer relationship
      </Heading>
      {load.kind === 'loading' ? (
        <Paragraph role="status" className="acme-muted">
          Loading this customer&apos;s history…
        </Paragraph>
      ) : load.kind === 'error' ? (
        <>
          <Paragraph className="acme-warning" role="alert">
            Couldn&apos;t load this customer: {load.message}
          </Paragraph>
          <Button title="Try again" onPress={() => void read().then(apply)} />
        </>
      ) : (
        <Profile
          data={load.data}
          segments={segments}
          setSegments={setSegments}
          advisor={advisor}
          setAdvisor={setAdvisor}
          noteKind={noteKind}
          setNoteKind={setNoteKind}
          noteBody={noteBody}
          setNoteBody={setNoteBody}
          saving={saving}
          onSaveSegments={() => void send('segments', '', 'PATCH', { segments }, 'Segments saved.')}
          onSaveAdvisor={() => void send('advisor', '', 'PATCH', { advisor: advisor === '' ? null : advisor }, advisor === '' ? 'Advisor removed.' : 'Advisor assigned.')}
          onAddNote={() =>
            void send('note', '/notes', 'POST', { kind: noteKind, body: noteBody }, 'Note added.').then((ok) => {
              if (ok) setNoteBody('');
            })
          }
        />
      )}
      {notice ? (
        <Paragraph role={notice.tone} className={notice.tone === 'alert' ? 'acme-warning' : 'acme-muted'}>
          {notice.text}
        </Paragraph>
      ) : null}
    </Section>
  );
}

interface ProfileProps {
  data: CrmProfileResponse;
  segments: CustomerSegment[];
  setSegments: (next: CustomerSegment[]) => void;
  advisor: string;
  setAdvisor: (next: string) => void;
  noteKind: NoteKind;
  setNoteKind: (next: NoteKind) => void;
  noteBody: string;
  setNoteBody: (next: string) => void;
  saving: Saving;
  onSaveSegments: () => void;
  onSaveAdvisor: () => void;
  onAddNote: () => void;
}

function Profile(props: ProfileProps) {
  const { data } = props;
  const { customer, permissions } = data;
  const consent = (['email', 'sms', 'push'] as const).filter((c) => customer.consent[c]).map((c) => CONSENT_LABELS[c]);
  const place = [customer.location.city, customer.location.region, customer.location.country].filter(Boolean).join(', ');
  return (
    <View className="acme-stack">
      <List>
        <ListItem className="acme-key-value">
          <Text className="acme-muted">Advisor</Text>
          <Text>{customer.advisor?.name ?? 'Unassigned'}</Text>
        </ListItem>
        <ListItem className="acme-key-value">
          <Text className="acme-muted">Segments</Text>
          <Text>{customer.segments.length > 0 ? customer.segments.map((s) => SEGMENT_LABELS[s]).join(', ') : 'None'}</Text>
        </ListItem>
        <ListItem className="acme-key-value">
          <Text className="acme-muted">Marketing consent</Text>
          <Text>{consent.length > 0 ? `${consent.join(', ')} (updated ${when(customer.consentUpdatedAt)})` : 'None given'}</Text>
        </ListItem>
        <ListItem className="acme-key-value">
          <Text className="acme-muted">Location</Text>
          <Text>
            {place || 'Not given'}
            {customer.location.timeZone ? ` · ${customer.location.timeZone}` : ''}
          </Text>
        </ListItem>
        <ListItem className="acme-key-value">
          <Text className="acme-muted">Store account</Text>
          <Text>{customer.commerceLinked ? 'Linked' : 'Not linked'}</Text>
        </ListItem>
      </List>
      <Paragraph className="acme-muted">Only the customer can change their marketing consent, from their account settings.</Paragraph>

      {permissions.canEditSegments ? (
        <Fieldset className="acme-stack">
          <Legend className="acme-title">Segments</Legend>
          {CUSTOMER_SEGMENTS.map((segment) => (
            <Checkbox
              key={segment}
              label={SEGMENT_LABELS[segment]}
              checked={props.segments.includes(segment)}
              onChange={(on) => props.setSegments(on ? [...props.segments, segment] : props.segments.filter((s) => s !== segment))}
            />
          ))}
          <Button title="Save segments" onPress={props.onSaveSegments} loading={props.saving === 'segments'} disabled={props.saving !== null} />
        </Fieldset>
      ) : null}

      {permissions.canAssignAdvisor ? (
        <View className="acme-stack">
          <Select
            label="Advisor"
            hint="Sales reps and designers see only the customers assigned to them."
            value={props.advisor}
            onValueChange={props.setAdvisor}
            options={[{ value: '', label: 'Unassigned' }, ...data.advisors.map((a) => ({ value: a.id, label: a.name }))]}
          />
          <Button title="Save advisor" onPress={props.onSaveAdvisor} loading={props.saving === 'advisor'} disabled={props.saving !== null} />
        </View>
      ) : null}

      <Heading level={3}>Orders and returns (from Medusa)</Heading>
      <Commerce commerce={data.commerce} />

      <Heading level={3}>Quotes</Heading>
      <DataTable caption="Quotes" data={data.quotes.items} columns={quoteColumns} getRowId={(q) => q.id} emptyText="No quotes yet." />
      <More shown={data.quotes.hasMore} what="quotes" />

      <Heading level={3}>Appointments</Heading>
      <DataTable caption="Appointments" data={data.appointments.items} columns={appointmentColumns} getRowId={(a) => a.id} emptyText="No appointments booked." />
      <More shown={data.appointments.hasMore} what="appointments" />

      <Heading level={3}>Conversations</Heading>
      <DataTable caption="Conversations" data={data.conversations.items} columns={conversationColumns} getRowId={(c) => c.id} emptyText="No conversations yet." />
      <More shown={data.conversations.hasMore} what="conversations" />

      <Heading level={3}>Notes</Heading>
      {data.notes.items.length === 0 ? (
        <Paragraph className="acme-muted">No notes yet. The customer never sees staff notes.</Paragraph>
      ) : (
        <List className="acme-stack">
          {data.notes.items.map((note) => (
            <ListItem key={note.id} className="acme-stack">
              <Text className="acme-muted">
                {NOTE_KIND_LABELS[note.kind]} · {note.author?.name ?? 'Former staff member'} · {when(note.createdAt)}
              </Text>
              <Paragraph>{note.body}</Paragraph>
            </ListItem>
          ))}
        </List>
      )}
      <More shown={data.notes.hasMore} what="notes" />
      {permissions.canAddNote ? (
        <Fieldset className="acme-stack">
          <Legend className="acme-title">Add a note</Legend>
          <Select label="Type" value={props.noteKind} onValueChange={(v) => props.setNoteKind(v as NoteKind)} options={NOTE_KINDS.map((k) => ({ value: k, label: NOTE_KIND_LABELS[k] }))} />
          <Textarea
            label="Note"
            hint="Staff only. Notes can't be edited; add a new note to correct one."
            value={props.noteBody}
            onChangeText={props.setNoteBody}
            maxLength={MAX_NOTE_LENGTH}
          />
          <Button title="Add note" onPress={props.onAddNote} loading={props.saving === 'note'} disabled={props.saving !== null || props.noteBody.trim() === ''} />
        </Fieldset>
      ) : null}

      <Heading level={3}>Recent activity</Heading>
      {data.activity.length === 0 ? (
        <Paragraph className="acme-muted">No activity yet.</Paragraph>
      ) : (
        <List>
          {data.activity.map((entry) => (
            <ListItem key={`${entry.kind}-${entry.id}`} className="acme-key-value">
              <Text>{entry.label}</Text>
              <Text className="acme-muted">{when(entry.at)}</Text>
            </ListItem>
          ))}
        </List>
      )}
    </View>
  );
}
