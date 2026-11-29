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
import { type CSSProperties, useCallback, useEffect, useState } from 'react';
import type { CommerceStatus, VariantCommerce } from '../medusa/commerce.ts';

type Load = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'done'; status: CommerceStatus };

const box: CSSProperties = {
  border: '1px solid var(--color-border, #e6e6e6)',
  borderRadius: 'var(--field-border-radius, 5px)',
  padding: 'var(--spacer-3, 1rem)',
  marginBottom: 'var(--spacer-4, 1.5rem)',
  display: 'grid',
  gap: 'var(--spacer-2, 0.5rem)',
};
const label: CSSProperties = { fontSize: 13, fontWeight: 600, margin: 0 };
const muted: CSSProperties = { fontSize: 13, color: 'var(--color-text-secondary, rgba(0, 0, 0, 0.5))', margin: 0, lineHeight: 1.45 };
const row: CSSProperties = { display: 'grid', gridTemplateColumns: '1fr auto', gap: 4, fontSize: 13, alignItems: 'baseline' };
const link: CSSProperties = { fontSize: 13, fontWeight: 600, color: 'var(--color-text, inherit)', textDecoration: 'underline', textUnderlineOffset: 3 };
const bar = (width: string): CSSProperties => ({ height: 12, width, borderRadius: 3, background: 'var(--color-border, #e6e6e6)' });

function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency.toUpperCase() }).format(amount);
  } catch {
    return `${amount} ${currency.toUpperCase()}`;
  }
}

function stock(variant: VariantCommerce): { text: string; tone: CSSProperties } {
  if (variant.inventory_quantity === null) return { text: 'Not tracked', tone: muted };
  if (variant.inventory_quantity > 0) return { text: `${variant.inventory_quantity} in stock`, tone: { color: 'var(--color-text-success, inherit)' } };
  return { text: variant.allow_backorder ? 'Out of stock, backorders on' : 'Out of stock', tone: { color: 'var(--color-text-warning, inherit)' } };
}

function Body({ status }: { status: CommerceStatus }) {
  switch (status.state) {
    case 'not_configured':
      return <p style={muted}>Medusa is not connected to this admin, so price and stock cannot be shown. Your developer sets MEDUSA_BACKEND_URL and MEDUSA_PUBLISHABLE_KEY.</p>;
    case 'not_linked':
      return <p style={muted}>This document is not linked to a Medusa product yet. Products are created in Medusa and arrive here on the next sync.</p>;
    case 'not_on_sale':
      return (
        <>
          <p style={muted}>Shoppers cannot buy this product yet. In Medusa it is a draft, or it is not in the web sales channel. Publish it there to see its price and stock here.</p>
          <a href={status.medusa_admin_url} target="_blank" rel="noopener noreferrer" style={link}>
            Open in Medusa Admin
          </a>
        </>
      );
    case 'live':
      return (
        <>
          {status.variants.length === 0 ? <p style={muted}>This product has no variants in Medusa.</p> : null}
          {status.variants.map((variant) => {
            const level = stock(variant);
            return (
              <div key={variant.id} style={{ display: 'grid', gap: 2 }}>
                <div style={row}>
                  <span style={{ fontWeight: 600 }}>{variant.title ?? variant.sku ?? 'Variant'}</span>
                  <span>{variant.prices.length > 0 ? variant.prices.map((p) => money(p.amount, p.currency_code)).join(' · ') : 'No price'}</span>
                </div>
                <div style={row}>
                  <span style={muted}>{variant.sku ?? ''}</span>
                  <span style={{ ...muted, ...level.tone }}>{level.text}</span>
                </div>
              </div>
            );
          })}
          <p style={muted}>Price and stock are set in Medusa. Checked {new Date(status.checked_at).toLocaleTimeString()}.</p>
          <a href={status.medusa_admin_url} target="_blank" rel="noopener noreferrer" style={link}>
            Change price or stock in Medusa Admin
          </a>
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
    <section style={box} aria-labelledby="medusa-commerce-label" aria-busy={load.kind === 'loading'}>
      <p id="medusa-commerce-label" style={label}>
        Price and stock (from Medusa)
      </p>
      {load.kind === 'loading' ? (
        <div style={{ display: 'grid', gap: 6 }} aria-label="Loading price and stock">
          <div style={bar('80%')} />
          <div style={bar('55%')} />
        </div>
      ) : load.kind === 'error' ? (
        <>
          <p style={muted} role="alert">
            Couldn&apos;t check Medusa: {load.message}
          </p>
          <button type="button" onClick={() => void refresh()} style={{ ...link, background: 'none', border: 0, padding: 0, cursor: 'pointer', justifySelf: 'start' }}>
            Try again
          </button>
        </>
      ) : (
        <Body status={load.status} />
      )}
    </section>
  );
}
