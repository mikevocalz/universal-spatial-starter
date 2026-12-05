import { useEffect, useRef } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import type { RegisterState } from '@acme/commerce/square-pos/register-store';
import { errorMessage, formatMoney } from '@acme/commerce/square-pos/copy';
import { Banner, Button, LoadingSkeleton, TextField, useStore } from '@acme/ui';
import { SemanticSearchBar } from '@acme/ui/SemanticSearchBar';
import { Pressable, Section, Text, View } from '@acme/ui/tw';
import { posCopy as copy } from './copy';
import { PanelHeading, useWide, variantName } from './parts';
import { usePosUi } from './ui-store';

type Register = StoreApi<RegisterState>;

/**
 * The code field takes a Bluetooth or USB keyboard-wedge scanner (it types
 * the code and presses return) and typed SKUs. It keeps focus after a scan
 * so the next item can be scanned without touching the screen.
 */
function CodeField({ register }: { register: Register }) {
  const code = usePosUi((state) => state.code);
  const set = usePosUi((state) => state.set);
  const scanMiss = useStore(register, (state) => state.scanMiss);
  // The kit's native field has no autoFocus prop; its handle focuses it.
  const field = useRef<{ focus: () => void }>(null);
  // A tablet on the counter usually has a scanner paired; on a phone the keyboard would cover the results.
  const wide = useWide();

  useEffect(() => {
    if (wide) field.current?.focus();
  }, [wide]);

  const submit = async () => {
    const value = code.trim();
    if (!value) return;
    if (await register.getState().scan(value)) set('code', '');
    // Return may blur the field; the next scan goes to the same place.
    field.current?.focus();
  };

  return (
    <View className="gap-2">
      <TextField
        ref={field}
        label={copy.scan.label}
        hint={copy.scan.hint}
        surface="raised"
        value={code}
        onChangeText={(value) => set('code', value)}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />
      {scanMiss ? (
        <Text role="status" className="font-sans text-sm text-text-muted">
          {copy.scan.miss(scanMiss)}
        </Text>
      ) : null}
    </View>
  );
}

function Results({ register }: { register: Register }) {
  const variants = useStore(register, (state) => state.variants);
  const status = useStore(register, (state) => state.catalogStatus);
  const error = useStore(register, (state) => state.catalogError);
  const query = useStore(register, (state) => state.query);
  const busy = useStore(register, (state) => state.cartBusy);

  if (status === 'error') {
    return (
      <Banner
        tone="danger"
        title={copy.search.failed}
        description={errorMessage(error?.code ?? 'unknown')}
        action={<Button title={copy.location.retry} variant="outline" size="md" onPress={() => void register.getState().search(query)} />}
      />
    );
  }
  if (status === 'loading' && variants.length === 0) {
    return (
      <View role="status" aria-label={copy.search.loading}>
        <LoadingSkeleton count={5} />
      </View>
    );
  }
  if (status === 'ready' && variants.length === 0) {
    return <Text className="font-sans text-base text-text-muted">{query.trim() ? copy.search.noMatch : copy.search.noItems}</Text>;
  }

  return (
    <View role="list" className="border-t border-border">
      {variants.map((variant) => {
        const name = variantName(variant);
        const price = variant.price ? formatMoney(variant.price) : copy.item.noPrice;
        const stock = copy.item.stock(variant.available_quantity);
        // Without a Medusa price at this location the cart cannot take the item.
        const disabled = !variant.price || busy;
        return (
          <View role="listitem" key={variant.variant_id}>
            <Pressable
              role="button"
              aria-label={`${copy.item.add(name)}, ${price}, ${stock}`}
              aria-disabled={disabled}
              disabled={disabled}
              onPress={() => void register.getState().add(variant.variant_id)}
              className={`min-h-11 flex-row items-center justify-between gap-3 border-b border-border px-1 py-3 active:bg-surface-sunken ${variant.price ? '' : 'opacity-60'}`}
            >
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className="font-sans text-base font-semibold text-text">{variant.product_title}</Text>
                <Text className="font-sans text-sm text-text-muted">{[variant.variant_title, variant.sku].filter(Boolean).join(', ')}</Text>
              </View>
              <View className="items-end gap-0.5">
                <Text className="font-sans text-base tabular-nums text-text">{price}</Text>
                <Text className="font-sans text-sm tabular-nums text-text-muted">{stock}</Text>
              </View>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

export function SellPanel({ register }: { register: Register }) {
  const query = usePosUi((state) => state.query);
  const set = usePosUi((state) => state.set);
  return (
    <Section aria-labelledby="pos-sell" className="gap-4">
      <PanelHeading id="pos-sell">{copy.views.sell}</PanelHeading>
      <CodeField register={register} />
      <SemanticSearchBar
        value={query}
        aria-label={copy.search.label}
        placeholder={copy.search.placeholder}
        debounceMs={300}
        onChangeText={(value) => {
          set('query', value);
          void register.getState().search(value);
        }}
      />
      <Results register={register} />
    </Section>
  );
}
