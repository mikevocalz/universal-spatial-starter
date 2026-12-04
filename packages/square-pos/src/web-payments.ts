import type { CardForm, TokenizeResult } from './types.ts';

// Square Web Payments SDK card form, card not present
// (https://developer.squareup.com/docs/web-payments/take-card-payment).
// The SDK renders the card fields in Square's own iframe, so card data never
// reaches this app; tokenize() returns a single-use token the server charges.
// Loaded from Square's CDN at run time, not installed from npm: Square serves
// the SDK only from its CDN and the script must not be bundled.

export const SANDBOX_SDK_URL = 'https://sandbox.web.squarecdn.com/v1/square.js';
export const PRODUCTION_SDK_URL = 'https://web.squarecdn.com/v1/square.js';

type SquareTokenResult = { status: string; token?: string; errors?: { message?: string }[] };
type SquareCard = { attach(target: string | HTMLElement): Promise<void>; tokenize(): Promise<SquareTokenResult>; destroy(): Promise<boolean> };
type SquarePayments = { card(): Promise<SquareCard> };
type SquareGlobal = { payments(applicationId: string, locationId: string): SquarePayments };

/** The CDN script for the application id's environment. Production ids are refused: the starter runs Square in Sandbox only. */
export function sdkUrlFor(applicationId: string): string {
  if (applicationId.startsWith('sandbox-')) return SANDBOX_SDK_URL;
  throw new Error('The Square Web Payments SDK is limited to Sandbox application ids in this starter.');
}

/** Turns Square's tokenize() answer into ours. Anything but status OK with a token is an error. */
export function readTokenResult(result: SquareTokenResult): TokenizeResult {
  if (result.status === 'OK' && typeof result.token === 'string' && result.token) return { status: 'ok', token: result.token };
  const message = result.errors?.map((e) => e.message).filter((m): m is string => Boolean(m)).join(' ') ?? '';
  return { status: 'error', message };
}

function squareGlobal(): SquareGlobal | null {
  const candidate: unknown = Reflect.get(globalThis, 'Square');
  if (typeof candidate === 'object' && candidate !== null && typeof Reflect.get(candidate, 'payments') === 'function') {
    return { payments: (applicationId, locationId) => Reflect.apply(Reflect.get(candidate, 'payments'), candidate, [applicationId, locationId]) };
  }
  return null;
}

let loading: Promise<SquareGlobal> | null = null;

function loadSdk(url: string): Promise<SquareGlobal> {
  const ready = squareGlobal();
  if (ready) return Promise.resolve(ready);
  if (loading) return loading;
  loading = new Promise<SquareGlobal>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = () => {
      const loaded = squareGlobal();
      if (loaded) resolve(loaded);
      else reject(new Error('The Square Web Payments SDK loaded without its global.'));
    };
    script.onerror = () => {
      loading = null;
      reject(new Error('The Square Web Payments SDK could not be loaded.'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** Mounts Square's card fields into `container` and returns the form handle takePayment uses. */
export async function mountSquareCardForm(container: HTMLElement, config: { applicationId: string; locationId: string }): Promise<CardForm> {
  const square = await loadSdk(sdkUrlFor(config.applicationId));
  const card = await square.payments(config.applicationId, config.locationId).card();
  await card.attach(container);
  return {
    async tokenize() {
      return readTokenResult(await card.tokenize());
    },
    async destroy() {
      await card.destroy();
    },
  };
}
