'use client';
// The product document's "Price and stock" panel (Products.ts, the
// `medusaCommerce` ui field). Read-only: Medusa owns price and stock
// (Prompt 3, section 1), so the panel shows them and links to Medusa Admin
// for changes. Data comes from this Payload server's
// `/products/:id/commerce` endpoint (medusa/commerce.ts), which holds the
// Medusa key; the browser never talks to Medusa.
//
// Styles use the Payload 4 admin's design tokens (--color-border,
// --color-text-*, --spacer-*, --field-border-radius), read from the running
// admin, so the panel follows its light and dark themes. Each has a fallback.
import { useConfig, useDocumentInfo } from '@payloadcms/ui';
import { useCallback, useEffect, useState } from 'react';
import { Section, Paragraph, Text, View, Link, Button } from '@acme/ui/html/host';
import type { CommerceStatus, VariantCommerce } from '../medusa/commerce.ts';

type Load = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'done'; status: CommerceStatus };

function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency.toUpperCase() }).format(amount);
  } catch {
    return `${amount} ${currency.toUpperCase()}`;
  }
}

function stock(variant: VariantCommerce): { text: string; tone: string } {
  if (variant.inventory_quantity === null) return { text: 'Not tracked', tone: 'acme-muted' };
  if (variant.inventory_quantity > 0) return { text: `${variant.inventory_quantity} in stock`, tone: 'acme-success' };
  return { text: variant.allow_backorder ? 'Out of stock, backorders on' : 'Out of stock', tone: 'acme-warning' };
}

function Body({ status }: { status: CommerceStatus }) {
  switch (status.state) {
    case 'not_configured':
      return <Paragraph className="acme-muted">Medusa is not connected to this admin, so price and stock cannot be shown. Your developer sets MEDUSA_BACKEND_URL and MEDUSA_PUBLISHABLE_KEY.</Paragraph>;
    case 'not_linked':
      return <Paragraph className="acme-muted">This document is not linked to a Medusa product yet. Products are created in Medusa and arrive here on the next sync.</Paragraph>;
    case 'not_on_sale':
      return (
        <>
          <Paragraph className="acme-muted">Shoppers cannot buy this product yet. In Medusa it is a draft, or it is not in the web sales channel. Publish it there to see its price and stock here.</Paragraph>
          <Link href={status.medusa_admin_url} target="_blank" rel="noopener noreferrer" className="acme-action">
            Open in Medusa Admin
          </Link>
        </>
      );
    case 'live':
      return (
        <>
          {status.variants.length === 0 ? <Paragraph className="acme-muted">This product has no variants in Medusa.</Paragraph> : null}
          {status.variants.map((variant) => {
            const level = stock(variant);
            return (
              <View key={variant.id} className="acme-stack">
                <View className="acme-key-value">
                  <Text className="acme-title">{variant.title ?? variant.sku ?? 'Variant'}</Text>
                  <Text>{variant.prices.length > 0 ? variant.prices.map((p) => money(p.amount, p.currency_code)).join(' · ') : 'No price'}</Text>
                </View>
                <View className="acme-key-value">
                  <Text className="acme-muted">{variant.sku ?? ''}</Text>
                  <Text className={level.tone}>{level.text}</Text>
                </View>
              </View>
            );
          })}
          <Paragraph className="acme-muted">Price and stock are set in Medusa. Checked {new Date(status.checked_at).toLocaleTimeString()}.</Paragraph>
          <Link href={status.medusa_admin_url} target="_blank" rel="noopener noreferrer" className="acme-action">
            Change price or stock in Medusa Admin
          </Link>
        </>
      );
  }
}

export function MedusaCommercePanel() {
  const { id } = useDocumentInfo();
  const { config } = useConfig();
  const [load, setLoad] = useState<Load>({ kind: 'loading' });

  const check = useCallback(async (): Promise<Load> => {
    try {
      const response = await fetch(`${config.serverURL ?? ''}${config.routes.api}/products/${encodeURIComponent(String(id))}/commerce`, { credentials: 'include' });
      const body = (await response.json().catch(() => ({}))) as CommerceStatus & { message?: string; errors?: { message?: string }[] };
      if (!response.ok) throw new Error(body.message ?? body.errors?.[0]?.message ?? `Payload answered ${response.status}.`);
      return { kind: 'done', status: body };
    } catch (error) {
      return { kind: 'error', message: error instanceof Error ? error.message : 'Something went wrong.' };
    }
  }, [config.routes.api, config.serverURL, id]);

  useEffect(() => {
    if (id === undefined) return;
    let current = true;
    void check().then((next) => current && setLoad(next));
    return () => {
      current = false;
    };
  }, [check, id]);

  const refresh = async () => {
    setLoad({ kind: 'loading' });
    setLoad(await check());
  };

  // A document that is not saved yet has nothing in Medusa to show.
  if (id === undefined) return null;

  return (
    <Section className="acme-admin acme-panel" aria-labelledby="medusa-commerce-label" aria-busy={load.kind === 'loading'}>
      <Paragraph id="medusa-commerce-label" className="acme-title">
        Price and stock (from Medusa)
      </Paragraph>
      {load.kind === 'loading' ? (
        <Paragraph role="status" className="acme-muted">Loading price and stock…</Paragraph>
      ) : load.kind === 'error' ? (
        <>
          <Paragraph className="acme-warning" role="alert">
            Couldn&apos;t check Medusa: {load.message}
          </Paragraph>
          <Button type="button" onPress={() => void refresh()} className="acme-action">
            Try again
          </Button>
        </>
      ) : (
        <Body status={load.status} />
      )}
    </Section>
  );
}
