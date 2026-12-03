// The native payment form: Stripe's PaymentSheet, with Apple Pay and Google
// Pay when the build config enables them (apps/mobile/app.config.ts, the
// @stripe/stripe-react-native config plugin). Card data goes from the sheet
// to Stripe; this code never sees it.
import { controlShape, semantic } from '@acme/theme';
import { PaymentSheetError, StripeProvider, useStripe } from '@stripe/stripe-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { readStripePublishableKey } from '../src/stripe-key.ts';
import { nativeColors } from './appearance.ts';
import type { StripePaymentProps } from './types.ts';

export type { StripePaymentProps } from './types.ts';

function Sheet({ session, merchantDisplayName, returnUrl, merchantCountryCode = 'US', merchantIdentifier, onSubmitted, onCancel, onFailed, scheme = 'light' }: StripePaymentProps) {
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  // The sheet is ready for one client secret at a time; a new session re-inits it.
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const ready = readyFor === session.clientSecret;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void initPaymentSheet({
      merchantDisplayName,
      paymentIntentClientSecret: session.clientSecret,
      returnURL: returnUrl,
      style: scheme === 'dark' ? 'alwaysDark' : 'alwaysLight',
      appearance: { colors: nativeColors(scheme), shapes: { ...controlShape.native } },
      ...(merchantIdentifier === undefined || merchantIdentifier === '' ? {} : { applePay: { merchantCountryCode } }),
      // testEnv stays on: this starter runs Google Pay in its test
      // environment until the owner is approved for production.
      googlePay: { merchantCountryCode, currencyCode: session.amount.currency, testEnv: true },
    }).then(({ error }) => {
      if (!live) return;
      if (error === undefined) setReadyFor(session.clientSecret);
      else setMessage('The payment form could not open.');
    });
    return () => {
      live = false;
    };
  }, [initPaymentSheet, session.clientSecret, session.amount.currency, merchantDisplayName, returnUrl, scheme, merchantIdentifier, merchantCountryCode]);

  const pay = async () => {
    setBusy(true);
    setMessage(null);
    const { error } = await presentPaymentSheet();
    setBusy(false);
    if (error === undefined) {
      // Stripe accepted the attempt; the caller polls the backend for "paid".
      onSubmitted();
    } else if (error.code === PaymentSheetError.Canceled) {
      onCancel?.();
    } else {
      setMessage(error.message);
      onFailed?.(error.message);
    }
  };

  return (
    <View testID="stripe-payment-sheet">
      {message === null ? null : (
        <Text accessibilityRole="alert" style={{ color: semantic.danger[scheme], marginBottom: 12 }}>
          {message}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready || busy, busy }}
        disabled={!ready || busy}
        onPress={() => void pay()}
        style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: semantic.cta[scheme], opacity: ready && !busy ? 1 : 0.6 }}
      >
        {ready ? <Text style={{ color: semantic['on-cta'][scheme] }}>{busy ? 'Confirming…' : 'Pay'}</Text> : <ActivityIndicator color={semantic['on-cta'][scheme]} />}
      </Pressable>
    </View>
  );
}

export function StripePayment(props: StripePaymentProps) {
  const key = readStripePublishableKey(props.publishableKey);
  if (key.kind !== 'ready') {
    return (
      <Text accessibilityRole="text" testID="stripe-payment-unconfigured" style={{ color: semantic['text-muted'][props.scheme ?? 'light'] }}>
        Card payment is not configured. {key.reason}
      </Text>
    );
  }
  return (
    <StripeProvider publishableKey={key.publishableKey} {...(props.merchantIdentifier ? { merchantIdentifier: props.merchantIdentifier } : {})}>
      <Sheet {...props} />
    </StripeProvider>
  );
}
