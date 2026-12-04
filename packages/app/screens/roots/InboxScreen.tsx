'use client';
import { lazy, Suspense, useEffect, useRef } from 'react';
import { Link } from 'solito/link';
import { useRouter } from 'solito/navigation';
import { ErrorMessage, StatusDot, TextField, Textarea } from '@acme/ui';
import { LINK_TEXT } from '@acme/ui/control-look';
import { H2, Section, Text, View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { inboxCopy } from '../../copy/inbox';
import { InboxError, listConversations, startConversation } from '../../inbox/api';
import type { Conversation, Topic } from '../../inbox/types';
import { usePushRegistration } from '../../inbox/use-push-registration';
import { entryPath } from '../../navigation/registry';
import { ActionButton, LiveStatus, SessionSkeleton, type FieldHandle } from '../account/parts';
import { useFields } from '../inbox/local-state';
import { ChoiceGroup, formatWhen, InboxPage, isAdvisor, SignedOutNotice, useInboxSession } from '../inbox/parts';
import { LazyEmptyState as EmptyState } from '../../content/lazy-empty-state';

const ConciergeText = lazy(() => import('../inbox/ConciergeText').then((module) => ({ default: module.ConciergeText })));
const ConciergeAvatar = lazy(() => import('../inbox/ConciergeAvatar').then((module) => ({ default: module.ConciergeAvatar })));

/** One thread in the list: who it is with, the last line, and an unread mark. */
function ConversationRow({ conversation }: { conversation: Conversation }) {
  const other = conversation.you === 'customer' ? conversation.staff : conversation.customer;
  const name = other?.name ?? inboxCopy.waitingForAdvisor;
  return (
    <Link href={`/inbox/${conversation.id}`}>
      <View role="listitem" className="min-h-16 gap-1 rounded-control border-b border-border px-2 py-4 hover:bg-surface-sunken in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
        <View className="flex-row items-baseline justify-between gap-4">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            {conversation.unread ? <StatusDot tone="ink" /> : null}
            <Text numberOfLines={1} className={`font-display text-lg text-text ${conversation.unread ? 'font-bold' : 'font-semibold'}`}>
              {conversation.subject}
            </Text>
            {conversation.unread ? <Text className="sr-only">{inboxCopy.unread}</Text> : null}
          </View>
          {conversation.lastMessageAt ? <Text className="shrink-0 font-sans text-sm tabular-nums text-text-muted">{formatWhen(conversation.lastMessageAt)}</Text> : null}
        </View>
        <Text className="font-sans text-sm font-semibold text-text-muted">{name}</Text>
        {conversation.lastMessagePreview ? (
          <Text numberOfLines={2} className="font-sans text-base text-text-muted">
            {conversation.lastMessagePreview}
          </Text>
        ) : null}
      </View>
    </Link>
  );
}

/** The new-conversation form. Staff also name the customer they are writing to. */
function NewConversation({ staff, onCancel }: { staff: boolean; onCancel: () => void }) {
  const router = useRouter();
  const [{ topic, subject, body, customerId, errors, busy }, set] = useFields<{
    topic: Topic;
    subject: string;
    body: string;
    customerId: string;
    errors: { subject?: string; body?: string; customerId?: string; form?: string };
    busy: boolean;
  }>(() => ({ topic: 'design', subject: '', body: '', customerId: '', errors: {}, busy: false }));
  const setErrors = (value: { subject?: string; body?: string; customerId?: string; form?: string }) => set('errors', value);
  const setBusy = (value: boolean) => set('busy', value);
  const subjectRef = useRef<FieldHandle>(null);

  useEffect(() => subjectRef.current?.focus(), []);

  const submit = async () => {
    if (busy) return;
    const next = {
      subject: subject.trim() === '' ? inboxCopy.subjectRequired : undefined,
      body: body.trim() === '' ? inboxCopy.messageRequired : undefined,
      customerId: staff && customerId.trim() === '' ? inboxCopy.customerIdRequired : undefined,
    };
    setErrors(next);
    if (next.subject || next.body || next.customerId) return;
    setBusy(true);
    try {
      const created = await startConversation({ topic, subject: subject.trim(), body: body.trim(), ...(staff ? { customerId: customerId.trim() } : {}) });
      router.push(`/inbox/${created.id}`);
    } catch (error) {
      setErrors({ form: error instanceof InboxError ? error.message : String(error) });
      setBusy(false);
    }
  };

  return (
    <Section aria-labelledby="inbox-new-heading" className="gap-5 border-t border-border pt-8">
      <H2 id="inbox-new-heading" className="my-0 font-display text-2xl font-semibold text-text">
        {inboxCopy.newHeading}
      </H2>
      <ChoiceGroup
        label={inboxCopy.topicLabel}
        options={(['design', 'sales'] as const).map((value) => ({ value, label: inboxCopy.topics[value].label, hint: inboxCopy.topics[value].hint }))}
        value={topic}
        onChange={(value) => set('topic', value as Topic)}
      />
      {staff ? (
        <TextField surface="raised" label={inboxCopy.customerIdLabel} hint={inboxCopy.customerIdHint} value={customerId} onChangeText={(value) => set('customerId', value)} error={errors.customerId} autoCapitalize="none" />
      ) : null}
      <TextField ref={subjectRef} surface="raised" label={inboxCopy.subjectLabel} value={subject} onChangeText={(value) => set('subject', value)} error={errors.subject} maxLength={160} />
      <Textarea label={inboxCopy.messageLabel} value={body} onChangeText={(value) => set('body', value)} error={errors.body} maxLength={4000} numberOfLines={5} />
      <LiveStatus>
        <ErrorMessage message={errors.form} />
      </LiveStatus>
      <View className="flex-row flex-wrap gap-3">
        <ActionButton title={busy ? inboxCopy.sending : inboxCopy.send} loading={busy} onPress={() => void submit()} />
        <ActionButton title={inboxCopy.cancel} look="secondary" onPress={onCancel} />
      </View>
    </Section>
  );
}

/**
 * The Inbox tab root: the reader's conversations, newest activity first, and
 * the form that starts one. Customers are routed to an advisor for the topic
 * they pick; staff see the threads assigned to them.
 */
export function InboxScreen() {
  const { signedIn, pending, role } = useInboxSession();
  const customerId = auth().useSession().user?.id;
  const [{ conversations, error, composing }, set] = useFields<{ conversations: Conversation[] | undefined; error: string | undefined; composing: boolean }>(() => ({
    conversations: undefined,
    error: undefined,
    composing: false,
  }));
  usePushRegistration(signedIn);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    listConversations()
      .then((found) => {
        if (!live) return;
        set('conversations', found);
        set('error', undefined);
      })
      .catch((caught: unknown) => {
        if (live) set('error', caught instanceof InboxError ? caught.message : String(caught));
      });
    return () => {
      live = false;
    };
  }, [signedIn, set]);

  if (pending) {
    return (
      <InboxPage title={inboxCopy.title}>
        <SessionSkeleton label={inboxCopy.loading} />
      </InboxPage>
    );
  }
  if (!signedIn) {
    return (
      <InboxPage title={inboxCopy.title}>
        <SignedOutNotice id="inbox-signed-out" heading={inboxCopy.signedOutHeading} body={inboxCopy.signedOutBody} action={inboxCopy.signIn} />
      </InboxPage>
    );
  }

  // Customers open threads; of the staff, sales reps and admins can open one
  // with a named customer. Designers answer in threads the customer opened.
  const canStart = role === 'customer' || role === 'sales-rep' || role === 'admin';
  const staff = isAdvisor(role);
  return (
    <InboxPage title={inboxCopy.title}>
      {composing ? (
        <NewConversation staff={staff} onCancel={() => set('composing', false)} />
      ) : (
        <View className="flex-row flex-wrap items-center gap-x-6 gap-y-3">
          {canStart ? <ActionButton title={inboxCopy.newOpen} onPress={() => set('composing', true)} /> : null}
          <Link href={entryPath('consultations')}>
            <View className="min-h-11 justify-center rounded-xs in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
              <Text className={`font-sans text-base font-semibold ${LINK_TEXT}`}>{inboxCopy.consultationsLink}</Text>
            </View>
          </Link>
        </View>
      )}
      {role === 'customer' && customerId ? <Suspense fallback={null}><ConciergeText key={customerId} instance="inbox" /></Suspense> : null}
      {role === 'customer' && customerId ? <Suspense fallback={null}><ConciergeAvatar key={customerId} /></Suspense> : null}
      <Section aria-labelledby="inbox-list-heading" className="gap-2 border-t border-border pt-8">
        <H2 id="inbox-list-heading" className="my-0 font-display text-2xl font-semibold text-text">
          {inboxCopy.listHeading}
        </H2>
        <LiveStatus>
          <ErrorMessage message={error} />
        </LiveStatus>
        {conversations === undefined && error === undefined ? <SessionSkeleton label={inboxCopy.loading} /> : null}
        {conversations !== undefined && conversations.length === 0 ? (
          <EmptyState motif="empty" title={inboxCopy.emptyHeading} description={inboxCopy.emptyBody} />
        ) : null}
        {conversations !== undefined && conversations.length > 0 ? (
          <View role="list" className="border-t border-border">
            {conversations.map((conversation) => (
              <ConversationRow key={conversation.id} conversation={conversation} />
            ))}
          </View>
        ) : null}
      </Section>
    </InboxPage>
  );
}
