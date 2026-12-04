'use client';
import { productImage } from '@acme/assets/images';
import { TextField, useInstanceStore, useStore } from '@acme/ui';
import { Photo } from '@acme/ui/Photo';
import { H1, Main, Pressable, Text, View } from '@acme/ui/tw';
import { bagCopy } from '../../../storefront/copy/bag';
import { checkoutCopy } from '../../../storefront/copy/checkout';
import { Price, useBagQuote, type QuoteAction } from '../../../storefront/parts';
import { directionLinks } from '../../../storefront/direction-links';
import { addressProblems, type AddressForm } from '../../commerce/address';
import { Block, PressAction } from '../../commerce/parts';
import { Masthead } from './index-parts';
import { type } from './index-style';

// The checkout screen of the labs direction routes, for judging the colour
// role maps on a form: the field edges, the one filled action, the error
// colour and the summary panel. It runs the real address checks
// (commerce/address.ts) on the server-priced bag (useBagQuote); delivery and
// payment need Medusa, so they stay closed, as they are on the real checkout
// before an address is sent.

const FIELDS: readonly { key: keyof AddressForm; label: string; autoComplete: string }[] = [
  { key: 'email', label: checkoutCopy.email, autoComplete: 'email' },
  { key: 'firstName', label: checkoutCopy.firstName, autoComplete: 'given-name' },
  { key: 'lastName', label: checkoutCopy.lastName, autoComplete: 'family-name' },
  { key: 'address1', label: checkoutCopy.address1, autoComplete: 'address-line1' },
  { key: 'city', label: checkoutCopy.city, autoComplete: 'address-level2' },
  { key: 'state', label: checkoutCopy.state, autoComplete: 'address-level1' },
  { key: 'postcode', label: checkoutCopy.postcode, autoComplete: 'postal-code' },
];

const EMPTY: AddressForm = { email: '', firstName: '', lastName: '', address1: '', address2: '', city: '', state: '', postcode: '', phone: '' };

interface AddressState {
  values: AddressForm;
  problems: Partial<Record<keyof AddressForm, string>>;
  sent: boolean;
}

export function IndexCheckout({ base, quoteAction }: { base: string; quoteAction: QuoteAction }) {
  const links = directionLinks(base);
  const { quote, pending } = useBagQuote(quoteAction);
  const form = useInstanceStore<AddressState>(() => ({ values: EMPTY, problems: {}, sent: false }));
  const values = useStore(form, (s) => s.values);
  const problems = useStore(form, (s) => s.problems);
  const sent = useStore(form, (s) => s.sent);
  const submit = () => {
    const found = addressProblems(values);
    form.setState({ problems: found, sent: Object.keys(found).length === 0 });
  };
  return (
    <View className="min-h-screen w-full bg-bg">
      <Masthead links={links} />
      <Main aria-busy={pending} className="w-full max-w-content-wide gap-8 self-center px-4 pb-24 pt-8 md:px-10">
        <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{checkoutCopy.title}</H1>
        <View className="gap-10 lg:flex-row-reverse lg:items-start">
          <View className="gap-4 bg-surface-raised p-6 lg:sticky lg:top-6 lg:flex-1">
            <Block id="labs-checkout-summary" heading={checkoutCopy.summaryHeading}>
              {quote.lines.map((line) => (
                <View key={line.key} className="flex-row items-center gap-4">
                  <Photo image={productImage(line.product.slug, 'packshot')} alt={line.product.title} className="aspect-[4/5] w-16 bg-surface-sunken" sizes="64px" />
                  <View className="min-w-0 flex-1 gap-1">
                    <Text className={`${type} text-base`}>{line.product.title} × {line.quantity}</Text>
                    <Text className={`${type} text-sm text-text-muted`}>{bagCopy.materialLabel}: {line.material.name}</Text>
                  </View>
                  <Price money={line.total} className={`${type} text-base`} />
                </View>
              ))}
              <View className="gap-2 border-t border-border pt-3">
                <View className="flex-row items-baseline justify-between gap-4">
                  <Text className={`${type} text-base`}>{checkoutCopy.subtotal}</Text>
                  <Price money={quote.subtotal} className={`${type} text-base`} />
                </View>
                <View className="flex-row items-baseline justify-between gap-4">
                  <Text className={`${type} text-base`}>{checkoutCopy.delivery}</Text>
                  <Text className={`${type} text-base text-text-muted`}>{checkoutCopy.deliveryPending}</Text>
                </View>
                <View className="flex-row items-baseline justify-between gap-4">
                  <Text className={`${type} text-base`}>{checkoutCopy.tax}</Text>
                  <Text className={`${type} text-base text-text-muted`}>{bagCopy.taxValue}</Text>
                </View>
              </View>
            </Block>
          </View>
          <View className="gap-8 lg:basis-7/12">
            {sent ? (
              <Block
                id="labs-checkout-address"
                heading={checkoutCopy.contactHeading}
                aside={
                  <Pressable role="button" onPress={() => form.setState({ sent: false })} className="min-h-11 justify-center px-1 focus-visible:outline-2 focus-visible:outline-focus">
                    <Text className={`${type} text-base underline`}>{checkoutCopy.edit}</Text>
                  </Pressable>
                }
              >
                <Text className={`${type} text-base text-text-muted`}>
                  {values.email} · {values.firstName} {values.lastName}, {values.address1}, {values.city} {values.state.toUpperCase()} {values.postcode}
                </Text>
              </Block>
            ) : (
              <Block id="labs-checkout-address" heading={checkoutCopy.contactHeading} body={checkoutCopy.contactBody}>
                <View className="gap-5">
                  {FIELDS.map((f) => (
                    <TextField
                      key={f.key}
                      surface="raised"
                      label={f.label}
                      value={values[f.key]}
                      onChangeText={(text: string) => form.setState((s) => ({ values: { ...s.values, [f.key]: text } }))}
                      error={problems[f.key]}
                      autoCorrect={false}
                      autoComplete={f.autoComplete as never}
                    />
                  ))}
                  <Text className={`${type} text-sm text-text-muted`}>{checkoutCopy.usOnly}</Text>
                  <PressAction label={checkoutCopy.continueToDelivery} onPress={submit} />
                </View>
              </Block>
            )}
            <Block id="labs-checkout-delivery" heading={checkoutCopy.deliveryHeading} body={sent ? bagCopy.checkoutNote : checkoutCopy.deliveryBody} />
            <Block id="labs-checkout-payment" heading={checkoutCopy.paymentHeading} body={checkoutCopy.paymentBody} />
          </View>
        </View>
      </Main>
    </View>
  );
}
