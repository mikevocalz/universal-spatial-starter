'use client';

import { useEffect, useRef, useState } from 'react';
import type { GroceryConsent, GroceryConsentChange } from '@acme/commerce/storefront/restaurant';
import { minorToAmount } from '@acme/commerce/storefront/restaurant';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { Button, ErrorMessage } from '@acme/ui';
import { FixedSemanticSelect } from '@acme/ui/FixedSemanticSelect';
import { Pressable, Text, View } from '@acme/ui/tw';
import { commerceClient } from '../../storefront/bag';
import { groceryRequestId } from './grocery-request-id';
import { amountText, ChangeLink } from './parts';

type Props = {
  cartId: string; lineId: string; locationId: string; variantId: string; productId: string;
  title: string; handle: string; currency: string; quantity: number; unitPrice: number;
};
type Loaded = { consent: GroceryConsent | null; product: StoreProductWithContent | null };
const readKind = (error: unknown) => error instanceof Error && 'kind' in error ? error.kind : null;

export default function GroceryPreference(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-1">
      <Pressable role="button" aria-label={`Substitution preference for ${props.title}`} aria-expanded={open}
        className="min-h-11 self-start justify-center rounded-xs px-1 focus-visible:ring-2 focus-visible:ring-focus"
        onPress={() => setOpen(!open)}>
        <Text className="font-sans text-base text-text underline">Substitution preference</Text>
      </Pressable>
      {open ? <PreferencePanel {...props} /> : null}
    </View>
  );
}

function PreferencePanel(props: Props) {
  const { cartId, lineId, handle, locationId, title, currency, productId, variantId, quantity, unitPrice } = props;
  const [loaded, setLoaded] = useState<Loaded | 'error' | null>(null);
  const [pick, setPick] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: true; reload?: true } | null>(null);
  const intent = useRef<{ key: string; id: string } | null>(null);
  const writing = useRef(false);

  useEffect(() => {
    let current = true;
    void commerceClient().then((api) => Promise.all([
      api.cart.groceryConsent(cartId, lineId),
      api.products.byHandle(handle).catch(() => null),
    ])).then(([consent, product]) => {
      if (!current) return;
      setLoaded({ consent, product });
      setPick(consent?.substitute_variant_id ?? '');
    }, () => { if (current) setLoaded('error'); });
    return () => { current = false; };
  }, [attempt, cartId, lineId, handle]);

  const reload = () => {
    intent.current = null;
    setLoaded(null);
    setFeedback(null);
    setAttempt((value) => value + 1);
  };
  const data = loaded && loaded !== 'error' ? loaded : null;
  const consent = data?.consent ?? null;
  const saved = consent?.substitute_variant_id ?? null;
  const stale = consent && (consent.original_variant_id !== variantId || consent.location_id !== locationId ||
    consent.quantity !== quantity || consent.currency_code !== currency || minorToAmount(consent.max_unit_minor, currency) !== unitPrice);
  const cap = consent ? minorToAmount(consent.max_unit_minor, currency) : unitPrice;
  const variants = data?.product?.id === productId ? data.product.variants ?? [] : [];
  const options = variants.flatMap(({ id, title: name, sku, calculated_price }) => {
    const amount = calculated_price?.calculated_amount;
    return id !== variantId && sku && typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 && amount <= cap
      ? [{ value: id, label: `${name} · ${amountText(amount, currency)}` }] : [];
  });
  const choice = options.some(({ value }) => value === pick) ? pick : '';
  const savedName = variants.find(({ id }) => id === saved)?.title;

  async function save(variant: string | null) {
    if (!data || writing.current || feedback?.reload || (variant ? stale || variant !== choice : !saved)) return;
    const expected_version = consent?.version ?? 0;
    const key = JSON.stringify([expected_version, variant]);
    let request_id: string;
    try {
      request_id = intent.current?.key === key ? intent.current.id : groceryRequestId();
    } catch {
      setFeedback({ message: 'Open the secure shop to change this preference.', error: true });
      return;
    }
    intent.current = { key, id: request_id };
    const fields = { line_id: lineId, expected_version, request_id };
    const change: GroceryConsentChange = variant
      ? { ...fields, allow_substitution: true, substitute_variant_id: variant }
      : { ...fields, allow_substitution: false };
    writing.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const next = await (await commerceClient()).cart.setGroceryConsent(cartId, change);
      setLoaded({ ...data, consent: next });
      setPick(next.substitute_variant_id ?? '');
      intent.current = null;
      setFeedback({ message: variant ? 'Substitution preference saved.' : 'Substitution preference removed.' });
    } catch (error) {
      if (readKind(error) === 'conflict') {
        setFeedback({ message: 'Your bag or preference changed. Reload before trying again.', error: true, reload: true });
      } else {
        setFeedback({ message: readKind(error) === 'refused' && error instanceof Error ? error.message : 'Couldn’t confirm the preference. Try again.', error: true });
      }
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  return (
    <View role="group" aria-label={`Substitution options for ${title}`} className="gap-2 rounded-media border border-border p-3">
      {loaded === null ? <Text accessibilityLiveRegion="polite" className="text-sm text-text-muted">Loading substitution preference…</Text> : null}
      {loaded === 'error' ? <><ErrorMessage message="Couldn’t load the preference." /><ChangeLink label="Retry" onPress={reload} /></> : null}
      {data ? <>
        <Text className="text-sm text-text-muted">Choose one alternative, up to {amountText(cap, currency)} each. Saving a preference does not change this bag or charge you.</Text>
        {saved ? <Text className="text-sm text-text">{savedName ? `Saved alternative: ${savedName}` : 'An alternative is saved for this item.'}</Text> : null}
        {stale ? <ErrorMessage message="This line changed. Remove it and add it again to choose a new substitute." /> : null}
        {!stale && options.length ? (
          <>
            <FixedSemanticSelect label={`Alternative for ${title}`} value={choice} options={[{ value: '', label: 'Choose an alternative' }, ...options]} onValueChange={setPick} />
            <Button title="Allow this substitute" disabled={!choice || choice === saved || busy || feedback?.reload} onPress={() => void save(choice)} />
          </>
        ) : !stale ? <Text className="text-sm text-text-muted">No alternatives are available to select.</Text> : null}
        {saved ? <Button title="Remove preference" disabled={busy || feedback?.reload} onPress={() => void save(null)} /> : null}
      </> : null}
      {feedback?.error ? <ErrorMessage message={feedback.message} /> : feedback ? (
        <Text accessibilityLiveRegion="polite" className="text-sm text-text">{feedback.message}</Text>
      ) : null}
      {feedback?.reload ? <ChangeLink label="Reload preference" onPress={reload} /> : null}
    </View>
  );
}
