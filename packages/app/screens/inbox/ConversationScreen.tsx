'use client';
import { useCallback, useEffect } from 'react';
import { Link } from 'solito/link';
import { ErrorMessage, IconButton, TextField, Textarea } from '@acme/ui';
import { SemanticSearchBar } from '@acme/ui/SemanticSearchBar';
import { Card } from '@acme/ui/Card';
import { X } from '@acme/ui/icons';
import { LINK_TEXT } from '@acme/ui/control-look';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { RouteButton } from '../account/route-button';
import { useBusinessModule } from '../../business/modules-context';
import { consultationsCopy } from '../../copy/consultations';
import { threadCopy } from '../../copy/inbox';
import { acceptQuote, buildQuote, fetchConversation, InboxError, listMySlots, listCustomerRooms, markRead, searchCatalog, sendMessage, withdrawQuote, type Outgoing } from '../../inbox/api';
import type { CatalogProduct, Conversation, Message, Quote, RoomRef, Slot } from '../../inbox/types';
import { useConversation } from '../../inbox/use-conversation';
import { ActionButton, LiveStatus, SessionSkeleton } from '../account/parts';
import { useFields } from './local-state';
import { ChoiceGroup, formatMoney, formatWhen, InboxPage, isAdvisor, SignedOutNotice, useInboxSession } from './parts';

const message = (error: unknown) => (error instanceof InboxError ? error.message : String(error));

/**
 * Puts a quote's lines in the customer's Medusa bag (M5's bag store). True
 * when every line made it.
 */
async function addQuoteToBag(quote: Quote): Promise<boolean> {
  const { bagStore, hydrateBag } = await import('../../storefront/bag');
  await hydrateBag();
  let ok = true;
  for (const line of quote.lines) {
    if (!line.variantId) continue;
    if (!(await bagStore.getState().add(line.variantId, line.quantity))) ok = false;
  }
  return ok;
}

function QuoteCard({ quote, side, onChanged }: { quote: Quote; side: 'customer' | 'staff'; onChanged: (quote: Quote) => void }) {
  const [{ confirming, busy, error, bagFailed }, set] = useFields<{ confirming: boolean; busy: 'accept' | 'withdraw' | undefined; error: string | undefined; bagFailed: boolean }>(() => ({
    confirming: false,
    busy: undefined,
    error: undefined,
    bagFailed: false,
  }));
  const setConfirming = (value: boolean) => set('confirming', value);
  const setBusy = (value: 'accept' | 'withdraw' | undefined) => set('busy', value);
  const setError = (value: string | undefined) => set('error', value);
  const setBagFailed = (value: boolean) => set('bagFailed', value);
  const total = formatMoney(quote.total, quote.currencyCode);
  const status = side === 'customer' ? threadCopy.quoteStatus[quote.status] : threadCopy.quoteStatusStaff[quote.status];

  // Accept first, so an expired or changed quote never reaches the bag; then add the lines.
  const accept = async () => {
    if (busy) return;
    setBusy('accept');
    setError(undefined);
    try {
      const accepted = quote.status === 'accepted' ? quote : await acceptQuote(quote.id);
      onChanged(accepted);
      setConfirming(false);
      setBagFailed(!(await addQuoteToBag(accepted)));
    } catch (caught) {
      setError(message(caught));
    } finally {
      setBusy(undefined);
    }
  };

  const withdraw = async () => {
    if (busy) return;
    setBusy('withdraw');
    setError(undefined);
    try {
      onChanged(await withdrawQuote(quote.id));
    } catch (caught) {
      setError(message(caught));
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <Card size="sm" className="gap-3">
      <View className="flex-row flex-wrap items-baseline justify-between gap-2">
        <Text className="font-sans text-sm font-semibold uppercase tracking-wide text-text-muted">{threadCopy.quoteCard}</Text>
        <Text className="font-sans text-sm font-semibold text-text">{status}</Text>
      </View>
      <Text className="font-display text-xl font-semibold text-text">{quote.title}</Text>
      {quote.room ? <Text className="font-sans text-sm text-text-muted">{threadCopy.fromRoom(quote.room.title)}</Text> : null}
      <View role="list" className="border-t border-border">
        {quote.lines.map((line, index) => (
          <View role="listitem" key={`${line.title}-${index}`} className="flex-row items-baseline justify-between gap-4 border-b border-border py-2">
            <Text className="min-w-0 flex-1 font-sans text-base text-text">
              {line.quantity} × {line.title}
            </Text>
            <Text className="font-sans text-base tabular-nums text-text">{formatMoney(line.unitPrice * line.quantity, quote.currencyCode)}</Text>
          </View>
        ))}
      </View>
      <View className="flex-row items-baseline justify-between">
        <Text className="font-sans text-base font-semibold text-text">{threadCopy.total}</Text>
        <Text className="font-display text-xl font-bold tabular-nums text-text">{total}</Text>
      </View>
      {quote.status === 'sent' && quote.expiresAt ? (
        <Text className="font-sans text-sm text-text-muted">{threadCopy.validUntil(new Date(quote.expiresAt).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }))}</Text>
      ) : null}
      <LiveStatus>
        <ErrorMessage message={error ?? (bagFailed ? threadCopy.bagFailed : undefined)} />
        {confirming ? <P className="my-0 font-sans text-base text-text">{threadCopy.confirmAccept(total)}</P> : null}
      </LiveStatus>
      {quote.status === 'sent' && side === 'customer' ? (
        <View className="flex-row flex-wrap gap-3">
          {confirming ? (
            <>
              <ActionButton title={busy === 'accept' ? threadCopy.accepting : threadCopy.confirm} loading={busy === 'accept'} onPress={() => void accept()} />
              <ActionButton title={threadCopy.cancel} look="secondary" onPress={() => setConfirming(false)} />
            </>
          ) : (
            <ActionButton title={threadCopy.accept} onPress={() => setConfirming(true)} />
          )}
        </View>
      ) : null}
      {quote.status === 'accepted' && side === 'customer' ? (
        <View className="flex-row flex-wrap items-center gap-4">
          {bagFailed ? <ActionButton title={busy === 'accept' ? threadCopy.accepting : threadCopy.retryBag} loading={busy === 'accept'} onPress={() => void accept()} /> : null}
          <Link href="/bag">
            <View className="min-h-11 justify-center rounded-xs in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
              <Text className={`font-sans text-base font-semibold ${LINK_TEXT}`}>{threadCopy.goToBag}</Text>
            </View>
          </Link>
        </View>
      ) : null}
      {quote.status === 'sent' && side === 'staff' ? (
        <ActionButton title={busy === 'withdraw' ? threadCopy.withdrawing : threadCopy.withdraw} look="secondary" loading={busy === 'withdraw'} onPress={() => void withdraw()} />
      ) : null}
    </Card>
  );
}

function MessageItem({ item, mine, side, onQuoteChanged }: { item: Message; mine: boolean; side: 'customer' | 'staff'; onQuoteChanged: (quote: Quote) => void }) {
  if (item.kind === 'system') {
    return (
      <View role="listitem" className="items-center py-2">
        <Text className="text-center font-sans text-sm text-text-muted">
          {item.body} · {formatWhen(item.createdAt)}
        </Text>
      </View>
    );
  }
  return (
    <View role="listitem" className={`max-w-full gap-2 py-2 ${mine ? 'items-end' : 'items-start'}`}>
      <Text className="font-sans text-sm text-text-muted">
        {mine ? threadCopy.you : (item.author?.name ?? '')} · {formatWhen(item.createdAt)}
      </Text>
      <View className={`w-full max-w-prose gap-3 ${mine ? 'items-end' : 'items-start'}`}>
        {item.product ? (
          <Card size="sm" className="w-full gap-1">
            <Text className="font-sans text-sm font-semibold uppercase tracking-wide text-text-muted">{threadCopy.productCard}</Text>
            <Text className="font-display text-lg font-semibold text-text">{item.product.title}</Text>
            {item.product.slug ? (
              <Link href={`/products/${item.product.slug}`}>
                <View className="min-h-11 justify-center rounded-xs in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
                  <Text className={`font-sans text-base font-semibold ${LINK_TEXT}`}>{threadCopy.viewProduct}</Text>
                </View>
              </Link>
            ) : null}
          </Card>
        ) : null}
        {item.room ? (
          <Card size="sm" className="w-full gap-1">
            <Text className="font-sans text-sm font-semibold uppercase tracking-wide text-text-muted">{threadCopy.roomCard}</Text>
            <Text className="font-display text-lg font-semibold text-text">{item.room.title}</Text>
          </Card>
        ) : null}
        {item.quote ? (
          <View className="w-full">
            <QuoteCard quote={item.quote} side={side} onChanged={onQuoteChanged} />
          </View>
        ) : null}
        {item.body ? (
          // Own messages sit on the sunken step, the other side's on a raised face with a keyline; the CTA colour stays on the view's primary action.
          <View className={`rounded-media px-4 py-3 ${mine ? 'bg-surface-sunken' : 'border border-border bg-surface-raised'}`}>
            <Text className="font-sans text-base text-text">{item.body}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Search the published catalog; used by the product share and the quote builder. */
function ProductSearch({ onPick, pickLabel }: { onPick: (product: CatalogProduct) => void; pickLabel: string }) {
  const [{ term, submitted, results, error }, set] = useFields<{ term: string; submitted: string; results: CatalogProduct[] | undefined; error: string | undefined }>(() => ({ term: '', submitted: '', results: undefined, error: undefined }));
  const query = term.trim();
  useEffect(() => {
    if (query.length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      searchCatalog(query)
        .then((found) => live && (set('results', found), set('error', undefined)))
        .catch(() => live && set('error', threadCopy.productSearchFailed));
    }, submitted === query ? 0 : 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, submitted, set]);
  return (
    <View className="gap-3">
      <SemanticSearchBar
        aria-label={threadCopy.searchLabel}
        placeholder={threadCopy.searchLabel}
        value={term}
        onChangeText={(value) => {
          if (value.trim() !== query) {
            set('results', undefined);
            set('error', undefined);
            set('submitted', '');
          }
          set('term', value.slice(0, 120));
        }}
        onSubmit={() => set('submitted', query)}
      />
      <ErrorMessage message={error} />
      {query.length >= 2 && !error ? (
        <Text accessibilityLiveRegion="polite" role="status" className="font-sans text-sm text-text-muted">
          {results === undefined ? threadCopy.productSearchLoading : results.length === 0 ? threadCopy.noResults : threadCopy.productSearchCount(results.length)}
        </Text>
      ) : null}
      <View role="list" className="gap-2">
        {(results ?? []).map((product) => (
          <View role="listitem" key={product.id} className="flex-row items-center justify-between gap-3 border-b border-border py-2">
            <Text className="min-w-0 flex-1 font-sans text-base text-text">{product.title}</Text>
            <ActionButton title={pickLabel} look="secondary" onPress={() => onPick(product)} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** The thread customer's room projects as a single choice; `none` adds a "None" option. */
function RoomPicker({ customerId, label, selected, onSelect, none }: { customerId: string; label: string; selected: string | undefined; onSelect: (id: string | undefined) => void; none?: string }) {
  const [{ rooms, error }, set] = useFields<{ rooms: RoomRef[] | undefined; error: string | undefined }>(() => ({ rooms: undefined, error: undefined }));
  useEffect(() => {
    let live = true;
    listCustomerRooms(customerId)
      .then((found) => {
        if (live) set('rooms', found);
      })
      .catch((caught: unknown) => {
        if (live) set('error', message(caught));
      });
    return () => {
      live = false;
    };
  }, [customerId, set]);
  if (error) return <ErrorMessage message={error} />;
  if (rooms === undefined) return <SessionSkeleton label={threadCopy.roomsLoading} />;
  if (rooms.length === 0) return <Text className="font-sans text-base text-text-muted">{threadCopy.noRooms}</Text>;
  return (
    <ChoiceGroup
      label={label}
      // '' stands for "no room" in the picker; the caller gets undefined.
      options={[...(none ? [{ value: '', label: none }] : []), ...rooms.map((room) => ({ value: room.id, label: room.title }))]}
      value={selected ?? ''}
      onChange={(value) => onSelect(value === '' ? undefined : value)}
    />
  );
}

type Line = { variantId: string; title: string; quantity: number };

/** The advisor's proposal builder: catalog lines, a title, a note and an optional room. Medusa prices it. */
function QuoteBuilder({ conversationId, customerId, onSent, onCancel }: { conversationId: string; customerId: string; onSent: (message: Message) => void; onCancel: () => void }) {
  const [{ title, note, room, lines, picked, quantity, error, busy }, set] = useFields<{
    title: string;
    note: string;
    room: string | undefined;
    lines: Line[];
    picked: CatalogProduct | undefined;
    quantity: string;
    error: string | undefined;
    busy: boolean;
  }>(() => ({ title: '', note: '', room: undefined, lines: [], picked: undefined, quantity: '1', error: undefined, busy: false }));
  const setLines = (value: Line[] | ((current: Line[]) => Line[])) => set('lines', value);
  const setPicked = (value: CatalogProduct | undefined) => set('picked', value);
  const setError = (value: string | undefined) => set('error', value);
  const setBusy = (value: boolean) => set('busy', value);

  const addVariant = (product: CatalogProduct, variant: CatalogProduct['variants'][number]) => {
    const count = Math.max(1, Math.min(50, Number.parseInt(quantity, 10) || 1));
    setLines((current) => {
      const existing = current.find((line) => line.variantId === variant.medusaId);
      if (existing) return current.map((line) => (line === existing ? { ...line, quantity: Math.min(50, line.quantity + count) } : line));
      return [...current, { variantId: variant.medusaId, title: `${product.title}, ${variant.title}`, quantity: count }];
    });
    setPicked(undefined);
    set('quantity', '1');
  };

  const send = async () => {
    if (busy) return;
    if (title.trim() === '') return setError(threadCopy.quoteTitleRequired);
    if (lines.length === 0) return setError(threadCopy.quoteNoLines);
    setBusy(true);
    setError(undefined);
    try {
      const result = await buildQuote({ conversationId, title: title.trim(), note: note.trim() || undefined, items: lines.map(({ variantId, quantity: qty }) => ({ variantId, quantity: qty })), room });
      onSent(result.message);
    } catch (caught) {
      setError(message(caught));
      setBusy(false);
    }
  };

  return (
    <Section aria-labelledby="quote-builder-heading" className="gap-5 border-t border-border pt-6">
      <H2 id="quote-builder-heading" className="my-0 font-display text-2xl font-semibold text-text">
        {threadCopy.buildQuote}
      </H2>
      <TextField surface="raised" label={threadCopy.quoteTitleLabel} value={title} onChangeText={(value) => set('title', value)} maxLength={160} />
      <Text className="font-sans text-sm font-semibold text-text">{threadCopy.quoteLines}</Text>
      {lines.length > 0 ? (
        <View role="list" className="border-t border-border">
          {lines.map((line) => (
            <View role="listitem" key={line.variantId} className="flex-row items-center justify-between gap-3 border-b border-border py-2">
              <Text className="min-w-0 flex-1 font-sans text-base text-text">
                {line.quantity} × {line.title}
              </Text>
              <IconButton
                variant="ghost"
                aria-label={threadCopy.removeLine(line.title)}
                icon={<X size={18} className="text-text-muted" />}
                onPress={() => setLines((current) => current.filter((candidate) => candidate !== line))}
              />
            </View>
          ))}
        </View>
      ) : null}
      {picked ? (
        <Card size="sm" className="gap-3">
          <Text className="font-display text-lg font-semibold text-text">{picked.title}</Text>
          <TextField surface="raised" label={threadCopy.quantityLabel} value={quantity} onChangeText={(value) => set('quantity', value)} keyboardType="number-pad" />
          <View className="flex-row flex-wrap gap-2">
            {picked.variants.map((variant) => (
              <ActionButton key={variant.medusaId} title={`${threadCopy.addLine}: ${variant.title}`} look="secondary" onPress={() => addVariant(picked, variant)} />
            ))}
          </View>
          <ActionButton title={threadCopy.cancel} look="secondary" onPress={() => setPicked(undefined)} />
        </Card>
      ) : (
        <ProductSearch pickLabel={threadCopy.addLine} onPick={setPicked} />
      )}
      <Textarea label={threadCopy.quoteNoteLabel} value={note} onChangeText={(value) => set('note', value)} maxLength={2000} numberOfLines={3} />
      <RoomPicker customerId={customerId} label={threadCopy.quoteRoomLabel} selected={room} onSelect={(value) => set('room', value)} none={threadCopy.noRoom} />
      <LiveStatus>
        <ErrorMessage message={error} />
      </LiveStatus>
      <View className="flex-row flex-wrap gap-3">
        <ActionButton title={busy ? threadCopy.sendingQuote : threadCopy.sendQuote} loading={busy} onPress={() => void send()} />
        <ActionButton title={threadCopy.cancel} look="secondary" onPress={onCancel} />
      </View>
    </Section>
  );
}

type Panel = 'none' | 'product' | 'room' | 'quote';

/**
 * One conversation: the messages with their product, room and quote cards,
 * kept live over the stream, and the composer. The advisor also builds
 * quotes here; the customer accepts them here.
 */
function ThreadVideo({ conversationId, staff }: { conversationId: string; staff: boolean }) {
  const [{ slot }, set] = useFields<{ slot?: Slot | undefined }>(() => ({}));
  useEffect(() => {
    let current = true;
    const read = () => listMySlots().then(slots => {
      if (current) set('slot', slots.find(row => row.conversationId === conversationId && row.status === 'booked' && Date.parse(row.endsAt) > Date.now()));
    }).catch(() => { /* The consultations link remains available. */ });
    void read();
    const timer = setInterval(() => void read(), 60000);
    return () => { current = false; clearInterval(timer); };
  }, [conversationId, set]);
  const booking = slot?.conversationId === conversationId ? slot : undefined;
  return <View className="items-start gap-2">
    {booking && <Text className="font-sans text-base text-text-muted">Video consultation · {formatWhen(booking.startsAt)}</Text>}
    <RouteButton href={booking?.canJoin ? '/consultations/' + booking.id + '/call' : '/consultations'}
      title={booking?.canJoin ? consultationsCopy.join : staff || booking ? 'View video consultations' : consultationsCopy.bookHeading} look="secondary" />
  </View>;
}

export function ConversationScreen({ id }: { id: string }) {
  const video = useBusinessModule('consultations');
  const { signedIn, pending, role } = useInboxSession();
  const [{ conversation, loadError, draft, panel, sendError, busy }, set] = useFields<{
    conversation: Conversation | undefined;
    loadError: string | undefined;
    draft: string;
    panel: Panel;
    sendError: string | undefined;
    busy: boolean;
  }>(() => ({ conversation: undefined, loadError: undefined, draft: '', panel: 'none', sendError: undefined, busy: false }));
  const thread = useConversation(id, signedIn);
  const setDraft = (value: string) => set('draft', value);
  const setPanel = (value: Panel) => set('panel', value);
  const setSendError = (value: string | undefined) => set('sendError', value);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    fetchConversation(id)
      .then((found) => live && set('conversation', found))
      .catch((caught: unknown) => live && set('loadError', message(caught)));
    return () => {
      live = false;
    };
  }, [id, signedIn, set]);

  // Reading the thread marks it read, again whenever a new message arrives.
  const newest = thread.messages[thread.messages.length - 1]?.id;
  useEffect(() => {
    if (signedIn && newest) void markRead(id).catch(() => undefined);
  }, [id, signedIn, newest]);

  const post = useCallback(
    async (outgoing: Outgoing) => {
      if (busy) return;
      set('busy', true);
      set('sendError', undefined);
      try {
        thread.add([await sendMessage(id, outgoing)]);
        set('draft', '');
        set('panel', 'none');
      } catch (caught) {
        set('sendError', message(caught));
      } finally {
        set('busy', false);
      }
    },
    [busy, id, thread, set],
  );

  const onQuoteChanged = useCallback(
    (quote: Quote) => thread.add(thread.messages.filter((item) => item.quote?.id === quote.id).map((item) => ({ ...item, quote }))),
    [thread],
  );

  if (pending) {
    return (
      <InboxPage title={threadCopy.title}>
        <SessionSkeleton label={threadCopy.loading} />
      </InboxPage>
    );
  }
  if (!signedIn) {
    return (
      <InboxPage title={threadCopy.title}>
        <SignedOutNotice id="thread-signed-out" heading={threadCopy.signedOutHeading} action={threadCopy.signIn} />
      </InboxPage>
    );
  }

  const side = conversation?.you ?? 'customer';
  const other = conversation ? (side === 'customer' ? conversation.staff : conversation.customer) : null;
  const closed = conversation?.status === 'closed';
  const error = loadError ?? thread.error;
  const me = side === 'customer' ? conversation?.customer.id : conversation?.staff?.id;
  // A quote waiting on the customer carries the view's one solid action (Accept), so Send steps down to outline.
  const quoteWaiting = side === 'customer' && thread.messages.some((item) => item.quote?.status === 'sent');

  return (
    <InboxPage title={conversation?.subject ?? threadCopy.title}>
      <View className="gap-1">
        {other ? <Text className="font-sans text-base font-semibold text-text">{threadCopy.with(other.name)}</Text> : null}
        <View role="status" aria-live="polite">
          <Text className="font-sans text-sm text-text-muted">{thread.state === 'reconnecting' ? threadCopy.reconnecting : ''}</Text>
        </View>
      </View>
      {video && conversation && <ThreadVideo conversationId={id} staff={side === 'staff'} />}
      <LiveStatus>
        <ErrorMessage message={error} />
      </LiveStatus>
      {thread.state === 'loading' && thread.messages.length === 0 ? <SessionSkeleton label={threadCopy.loading} /> : null}
      {thread.hasMore ? <ActionButton title={threadCopy.loadOlder} look="secondary" onPress={() => void thread.loadOlder().catch((caught: unknown) => setSendError(message(caught)))} /> : null}
      <View role="list" aria-label={conversation?.subject ?? threadCopy.title} className="gap-2">
        {thread.messages.map((item) => (
          <MessageItem key={item.id} item={item} mine={me !== undefined && item.author?.id === me} side={side} onQuoteChanged={onQuoteChanged} />
        ))}
      </View>

      {closed ? <Text className="font-sans text-base text-text-muted">{threadCopy.closed}</Text> : null}
      {!closed && conversation ? (
        <Section aria-label={threadCopy.composerLabel} className="gap-4 border-t border-border pt-6">
          {panel === 'product' ? <ProductSearch pickLabel={threadCopy.share} onPick={(product) => void post({ body: draft.trim() || undefined, product: product.id })} /> : null}
          {panel === 'room' ? (
            <RoomPicker customerId={conversation.customer.id} label={threadCopy.shareRoom} selected={undefined} onSelect={(room) => room && void post({ body: draft.trim() || undefined, room })} />
          ) : null}
          {panel === 'quote' ? (
            <QuoteBuilder
              conversationId={id}
              customerId={conversation.customer.id}
              onSent={(sent) => {
                thread.add([sent]);
                setPanel('none');
              }}
              onCancel={() => setPanel('none')}
            />
          ) : (
            <>
              <Textarea label={threadCopy.composerLabel} value={draft} onChangeText={setDraft} maxLength={4000} numberOfLines={3} />
              <LiveStatus>
                <ErrorMessage message={sendError} />
              </LiveStatus>
              <View className="flex-row flex-wrap gap-3">
                <ActionButton title={busy ? threadCopy.sending : threadCopy.send} look={quoteWaiting ? 'secondary' : 'primary'} loading={busy} disabled={draft.trim() === ''} onPress={() => void post({ body: draft.trim() })} />
                <ActionButton title={panel === 'product' ? threadCopy.cancel : threadCopy.shareProduct} look="secondary" onPress={() => setPanel(panel === 'product' ? 'none' : 'product')} />
                <ActionButton title={panel === 'room' ? threadCopy.cancel : threadCopy.shareRoom} look="secondary" onPress={() => setPanel(panel === 'room' ? 'none' : 'room')} />
                {side === 'staff' && isAdvisor(role) ? <ActionButton title={threadCopy.buildQuote} look="secondary" onPress={() => setPanel('quote')} /> : null}
              </View>
            </>
          )}
        </Section>
      ) : null}
    </InboxPage>
  );
}
