"use client";
// Loaded lazily by StripePayment.web.tsx. Mounts Stripe's Payment Element for
// a PaymentIntent the commerce backend created. Card data goes from the
// buyer's browser to Stripe inside Stripe's iframe; this code never sees it.
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { semantic } from "@acme/theme";
import { useState, type FormEvent } from "react";
import { webAppearance } from "./appearance.ts";
import type { StripePaymentProps } from "./types.ts";

// One Stripe.js instance per key for the page's lifetime, as Stripe advises.
const instances = new Map<string, Promise<Stripe | null>>();
function stripeFor(publishableKey: string): Promise<Stripe | null> {
  let instance = instances.get(publishableKey);
  if (instance === undefined) {
    instance = loadStripe(publishableKey);
    instances.set(publishableKey, instance);
  }
  return instance;
}

function PayForm({
  returnUrl,
  onSubmitted,
  onFailed,
  scheme = "light",
}: StripePaymentProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (stripe === null || elements === null || busy) return;
    setBusy(true);
    setMessage(null);
    // Redirect-based methods go to returnUrl; cards and wallets resolve here.
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: returnUrl },
      redirect: "if_required",
    });
    setBusy(false);
    if (error === undefined) {
      // Stripe accepted the attempt. Paid or not is the backend's answer:
      // the caller polls the order status next.
      onSubmitted();
      return;
    }
    const text =
      error.type === "card_error" || error.type === "validation_error"
        ? (error.message ?? "The payment did not go through.")
        : "The payment did not go through.";
    setMessage(text);
    onFailed?.(text);
  };

  const cta = semantic.cta[scheme];
  const onCta = semantic["on-cta"][scheme];
  return (
    <form onSubmit={submit} data-testid="stripe-payment-form">
      <PaymentElement options={{ layout: "tabs" }} />
      {message === null ? null : (
        <p role="alert" style={{ color: semantic.danger[scheme] }}>
          {message}
        </p>
      )}
      <button
        type="submit"
        disabled={stripe === null || busy}
        style={{
          marginTop: 16,
          width: "100%",
          minHeight: 48,
          background: cta,
          color: onCta,
          border: 0,
          opacity: busy ? 0.6 : 1,
        }}
      >
        {busy ? "Confirming…" : "Pay"}
      </button>
    </form>
  );
}

export function StripeForm(
  props: StripePaymentProps & { readonly publishableKey: string },
) {
  // Elements options are fixed once mounted, so a new payment session gets a
  // new Elements instance (and a fresh form) rather than confirming the old one.
  return (
    <Elements
      key={props.session.clientSecret}
      stripe={stripeFor(props.publishableKey)}
      options={{
        clientSecret: props.session.clientSecret,
        appearance: webAppearance(props.scheme ?? "light"),
      }}
    >
      <PayForm {...props} />
    </Elements>
  );
}
