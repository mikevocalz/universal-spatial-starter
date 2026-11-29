// Picks the commerce backend from configuration:
//   medusa        the Medusa adapter (the SDK loads on first call)
//   unconfigured  the in-memory demo store, with state `unconfigured` so every
//                 screen can say it is a demo
//   invalid       a provider whose every call fails with `unconfigured`, so a
//                 half-set environment shows an error instead of demo data
import type { CommerceConfig } from './env.ts';
import { CommerceError, isCommerceError } from './errors.ts';
import { createMedusaCommerce, loadMedusaSdk, type MedusaStoreSdk } from './medusa.ts';
import { createMemoryCommerce, type MemoryCommerce, type MemoryCommerceOptions } from './memory.ts';
import type { CommerceProvider, CommerceState } from './types.ts';

/**
 * The error hook later wiring connects to Sentry. `context` holds the method
 * name and the error code only: never a cart's contents, an address, an email
 * or a client secret.
 */
export type CommerceErrorHook = (domain: 'commerce', error: unknown, context: { readonly method: string; readonly code: string }) => void;

export interface CreateCommerceOptions {
  /** See {@link import('./medusa.ts').MedusaCommerceOptions.getAuthToken}. */
  readonly getAuthToken?: () => Promise<string | null> | string | null;
  readonly onError?: CommerceErrorHook;
  /** Options for the demo store used when Medusa is not configured. */
  readonly demo?: MemoryCommerceOptions;
  /** For tests: replaces the SDK import. */
  readonly loadSdk?: () => Promise<MedusaStoreSdk>;
}

/** Codes that mean the backend or the network failed, as opposed to a user or input problem. */
const REPORTED = new Set(['backend', 'network']);

const METHODS = [
  'listProducts',
  'getProduct',
  'createCart',
  'setLines',
  'getQuote',
  'startCheckout',
  'completeCheckout',
  'getOrderStatus',
  'requestRefund',
  'getDeliverySlots',
  'holdDeliverySlot',
] as const satisfies readonly (keyof CommerceProvider)[];

function withErrorHook<P extends CommerceProvider>(provider: P, onError: CommerceErrorHook | undefined): P {
  if (onError === undefined) return provider;
  const wrapped = { ...provider } as P;
  for (const method of METHODS) {
    const original = provider[method] as (...args: unknown[]) => Promise<unknown>;
    (wrapped as Record<string, unknown>)[method] = async (...args: unknown[]) => {
      try {
        return await original.apply(provider, args);
      } catch (error) {
        const code = isCommerceError(error) ? error.code : 'backend';
        if (REPORTED.has(code)) {
          try {
            onError('commerce', error, { method, code });
          } catch {
            // A failing reporter must not change what the caller sees.
          }
        }
        throw error;
      }
    };
  }
  return wrapped;
}

/** A demo store whose state says that Medusa is not configured. */
function demoStore(reason: string, options: MemoryCommerceOptions | undefined): MemoryCommerce {
  const memory = createMemoryCommerce(options);
  const state: CommerceState = { status: 'unconfigured', mode: 'demo', reason: `${reason} Demo mode: demo stock and prices, no money moves.` };
  return { ...memory, state: () => state };
}

function brokenStore(reason: string): CommerceProvider {
  const fail = async (): Promise<never> => {
    throw new CommerceError('unconfigured', reason);
  };
  const state: CommerceState = { status: 'error', mode: 'medusa', reason };
  return {
    mode: 'medusa',
    state: () => state,
    listProducts: fail,
    getProduct: fail,
    createCart: fail,
    setLines: fail,
    getQuote: fail,
    startCheckout: fail,
    completeCheckout: fail,
    getOrderStatus: fail,
    requestRefund: fail,
    getDeliverySlots: fail,
    holdDeliverySlot: fail,
  };
}

/**
 * The storefront's commerce provider. Read `state()` to know which backend
 * answers; in demo mode `mode` is `'demo'` and the UI must say so.
 */
export function createCommerce(config: CommerceConfig, options: CreateCommerceOptions = {}): CommerceProvider {
  switch (config.kind) {
    case 'medusa':
      return withErrorHook(
        createMedusaCommerce(
          { backendUrl: config.backendUrl, publishableKey: config.publishableKey, regionId: config.regionId, getAuthToken: options.getAuthToken },
          options.loadSdk ?? (() => loadMedusaSdk(config)),
        ),
        options.onError,
      );
    case 'unconfigured':
      return demoStore(config.reason, options.demo);
    case 'invalid':
      return brokenStore(config.reason);
  }
}
