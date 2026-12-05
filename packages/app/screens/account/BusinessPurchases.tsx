'use client';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { BusinessInvoice, BusinessPaymentTerms, BusinessPurchases, BusinessQuote } from '@acme/auth';
import { Banner, ErrorMessage, TextField, useInstanceStore, useStore } from '@acme/ui';
import { H3, P, Text, View } from '@acme/ui/tw';
import { commerceSession } from '../../storefront/commerce-session';
import { ActionButton, AuthSection, LiveStatus } from './parts';

type Invoice = BusinessInvoice & { paid: number; balance: number; status: string };
type Load =
  | { kind: 'loading' | 'unavailable' | 'hidden' }
  // Take wall-clock snapshots outside render and update them at expiry or on resume.
  | { kind: 'ready'; purchases: BusinessPurchases; invoices: Invoice[] | null; observedAt: number };
type State = { load: Load; version: number; selected: string | null; accepted: string | null };

const terms: Record<BusinessPaymentTerms, string> = {
  prepaid: 'Prepaid',
  net_15: 'Net 15 days',
  net_30: 'Net 30 days',
  net_60: 'Net 60 days',
};
const invoiceState: Record<string, string> = { open: 'Open', overdue: 'Overdue', paid: 'Paid', void: 'Void' };
const poPattern = /^[A-Za-z0-9][A-Za-z0-9 ._/#-]{0,63}$/;
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

function amount(value: number, currency: string) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value);
}

/** Loaded only while signed in; Medusa supplies access, amounts and acceptance. */
export function BusinessPurchasesSection() {
  // Server reads and opening a quote are infrequent. Compiler cache slots for
  // the nested render closures cost native bundle space without helping input.
  'use no memo';
  const store = useInstanceStore<State>(() => ({ load: { kind: 'loading' }, version: 0, selected: null, accepted: null }));
  const { load, version, selected, accepted } = useStore(store);

  useEffect(() => {
    let active = true;
    async function read() {
      const session = commerceSession();
      const result = await session.businessQuotes();
      if (!active) return;
      if (!result.ok) {
        store.setState({ load: { kind: 'unavailable' } });
      } else if (!result.data?.business) {
        store.setState({ load: { kind: 'hidden' } });
      } else {
        const invoices = await session.businessInvoices();
        if (active) store.setState({ load: { kind: 'ready', purchases: result.data, invoices: invoices.ok ? invoices.data.invoices : null, observedAt: Date.now() } });
      }
    }
    void read().catch(() => {
      if (active) store.setState({ load: { kind: 'unavailable' } });
    });
    return () => {
      active = false;
    };
  }, [store, version]);

  const purchases = load.kind === 'ready' ? load.purchases : null;
  useEffect(() => {
    if (!purchases || !purchases.quotes.some((quote) => quote.status === 'issued')) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    function observe() {
      clearTimeout(timer);
      if (!active || !purchases) return;
      const observedAt = Date.now();
      const current = store.getState().load;
      if (current.kind !== 'ready' || current.purchases !== purchases) return;
      if (current.observedAt !== observedAt) store.setState({ load: { ...current, observedAt } });
      let next = Infinity;
      for (const quote of purchases.quotes) {
        const deadline = Date.parse(quote.expires_at);
        if (quote.status === 'issued' && deadline > observedAt) next = Math.min(next, deadline);
      }
      // Timers use signed 32-bit delays. Re-arm rather than wrapping a far future date.
      if (Number.isFinite(next)) timer = setTimeout(observe, Math.min(next - observedAt, 2_147_483_647));
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') observe();
    });
    observe();
    return () => {
      active = false;
      clearTimeout(timer);
      subscription?.remove();
    };
  }, [purchases, store]);

  function reload() {
    store.setState((state) => ({ load: { kind: 'loading' }, selected: null, version: state.version + 1 }));
  }

  if (load.kind === 'hidden' || load.kind === 'loading') return null;
  if (load.kind !== 'ready') {
    return (
      <AuthSection id="account-business-purchases" heading="Business purchases">
        <P className="my-0 font-sans text-base text-text-muted">Business purchases could not load.</P>
        <View className="self-start"><ActionButton look="secondary" title="Try again" onPress={reload} /></View>
      </AuthSection>
    );
  }
  const { business, quotes } = load.purchases;
  if (!business) return null;
  return (
    <AuthSection id="account-business-purchases" heading="Business purchases" body="Review your account’s quotes and invoices.">
      <LiveStatus>
        {accepted ? <Banner tone="success" title="Quote accepted" description={`Invoice ${accepted} was issued.`} /> : null}
      </LiveStatus>
      <View className="gap-3">
        <H3 className="my-0 font-sans text-lg font-semibold text-text">Quotes</H3>
        {quotes.length === 0 ? <P className="my-0 font-sans text-sm text-text-muted">No quotes yet.</P> : null}
        {quotes.map((quote) => {
          const open = selected === quote.id;
          const deadline = Date.parse(quote.expires_at);
          const expired = !(deadline > load.observedAt);
          return (
            <View key={quote.id} className="gap-2 border-b border-border pb-3">
              <Text className="font-sans text-base font-semibold text-text">
                {amount(quote.agreed_subtotal, quote.currency_code)} quoted subtotal
              </Text>
              <Text className="font-sans text-sm text-text-muted">
                {quote.status === 'converted' ? 'Accepted' : quote.status === 'withdrawn' ? 'Withdrawn' : expired ? 'Expired' : 'Issued'} · {Number.isFinite(deadline) ? dateFormat.format(deadline) : 'Unknown'} expiry · {terms[quote.payment_terms]}
              </Text>
              <View className="self-start">
                <ActionButton look="secondary" title={open ? 'Close quote' : 'Review quote'} onPress={() => store.setState({ selected: open ? null : quote.id })} />
              </View>
              {open ? <QuoteDetails
                quote={quote}
                canAccept={business.can_accept_quotes}
                poRequired={business.po_required}
                expired={expired}
                onAccepted={(invoice) => {
                  store.setState({ accepted: invoice.number });
                  reload();
                }}
              /> : null}
            </View>
          );
        })}
      </View>
      <View className="gap-3">
        <H3 className="my-0 font-sans text-lg font-semibold text-text">Invoices</H3>
        {load.invoices === null ? (
          <View className="gap-2">
            <P className="my-0 font-sans text-sm text-text-muted">Invoices could not load.</P>
            <View className="self-start"><ActionButton look="secondary" title="Retry invoices" onPress={reload} /></View>
          </View>
        ) : load.invoices.length === 0 ? <P className="my-0 font-sans text-sm text-text-muted">No invoices yet.</P> :
          load.invoices.map((invoice) => (
            <View key={invoice.id} className="gap-1 border-b border-border pb-3">
              <Text className="font-sans text-base font-semibold text-text">{invoice.number} · {invoiceState[invoice.status] ?? 'See balance'}</Text>
              <Text className="font-sans text-sm text-text-muted">{amount(invoice.balance, invoice.currency_code)} due · {dateFormat.format(new Date(invoice.due_at))}</Text>
              <Text className="font-sans text-sm text-text-muted">{amount(invoice.amount, invoice.currency_code)} invoiced · {amount(invoice.paid, invoice.currency_code)} paid</Text>
              {invoice.po_number ? <Text className="font-sans text-sm text-text-muted">PO {invoice.po_number}</Text> : null}
            </View>
          ))}
      </View>
    </AuthSection>
  );
}

type QuoteAction = { value: string; error?: string; busy: boolean };

function QuoteDetails({ quote, canAccept, poRequired, expired, onAccepted }: {
  quote: BusinessQuote;
  canAccept: boolean;
  poRequired: boolean;
  expired: boolean;
  onAccepted: (invoice: BusinessInvoice) => void;
}) {
  const store = useInstanceStore<QuoteAction>(() => ({ value: '', busy: false }));
  const { value, error, busy } = useStore(store);

  async function accept() {
    if (store.getState().busy || !canAccept || quote.status !== 'issued') return;
    // Backgrounded or busy JS can delay the timer. Re-check on press so a
    // stale Accept button can only recover an order, never create a late one.
    const recoverOnly = expired || !(Date.parse(quote.expires_at) > Date.now());
    const po = recoverOnly ? '' : store.getState().value.trim();
    if (!recoverOnly && ((!po && poRequired) || (po && !poPattern.test(po)))) {
      store.setState({ error: po ? 'Use up to 64 letters, numbers, or standard PO punctuation.' : 'Enter a purchase-order number.' });
      return;
    }
    store.setState({ busy: true, error: undefined });
    try {
      const result = await commerceSession().acceptBusinessQuote(quote.id, po || undefined, recoverOnly);
      if (result.ok) {
        onAccepted(result.data.invoice);
      } else {
        store.setState({ error: 'This order could not be confirmed. Refresh the quote before retrying.' });
      }
    } catch {
      store.setState({ error: 'This order could not be confirmed. Refresh the quote before retrying.' });
    } finally {
      store.setState({ busy: false });
    }
  }

  return (
    <View className="gap-3 pt-2">
      {quote.lines.map((line, index) => (
        <Text key={line.item_id} className="font-sans text-sm text-text">
          {line.title ?? `Line ${index + 1}`} · {line.quantity} × {amount(line.unit_price, quote.currency_code)}
        </Text>
      ))}
      {quote.po_number ? <Text className="font-sans text-sm text-text-muted">PO {quote.po_number}</Text> : null}
      {quote.status === 'issued' && canAccept ? (
        <>
          <P className="my-0 font-sans text-sm text-text-muted">
            {expired ? 'An expired quote can’t be used to place a new order. Check here if you already accepted it.' : 'Accepting this quote places the order under the quoted terms and issues an invoice.'}
          </P>
          {!expired ? <TextField
            surface="raised"
            label={poRequired ? 'Purchase-order number (required)' : 'Purchase-order number (optional)'}
            value={value}
            onChangeText={(next) => store.setState({ value: next, error: undefined })}
            maxLength={64}
            autoCorrect={false}
          /> : null}
          <LiveStatus><ErrorMessage message={error} /></LiveStatus>
          <View className="self-start">
            <ActionButton title={expired ? 'Check existing order' : 'Accept quote and place order'} loading={busy} disabled={busy} onPress={() => void accept()} />
          </View>
        </>
      ) : quote.status === 'issued' ? <Text className="font-sans text-sm text-text-muted">An approver must accept this quote.</Text> : null}
    </View>
  );
}
