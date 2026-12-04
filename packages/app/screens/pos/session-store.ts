import { create } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import { randomUUID } from 'expo-crypto';
import type { SquarePosCheckout } from '@acme/commerce/square-pos';
import { createSquarePosClient, SquarePosRequestError, type SquarePosClient } from '@acme/commerce/square-pos/client';
import { createRegisterStore, type RegisterState } from '@acme/commerce/square-pos/register-store';
import { mobilePayments } from './mobile-payments';
import { usePosUi } from './ui-store';

/** Why the sign-in form is showing a message. */
export type SignInProblem = 'bad_credentials' | 'network' | 'unknown' | 'session_ended';

type Load = 'idle' | 'loading' | 'ready' | 'error';

interface PosSessionState {
  /** The core register store for this signed-in staff member, null when signed out. */
  readonly register: StoreApi<RegisterState> | null;
  readonly problem: SignInProblem | null;
  readonly sales: readonly SquarePosCheckout[];
  readonly salesStatus: Load;
  readonly salesError: SquarePosRequestError | null;
  readonly refundBusy: boolean;
  readonly refundError: SquarePosRequestError | null;
  signIn(baseUrl: string, email: string, password: string): Promise<boolean>;
  signOut(problem?: SignInProblem): void;
  loadSales(): Promise<void>;
  refund(checkoutId: string, input: { amountMinor?: number; reason: string; registerId?: string }): Promise<boolean>;
}

/** Idempotency keys: a v4 UUID is 36 characters of [0-9a-f-], inside the contract's 8 to 64 of [A-Za-z0-9_-]. */
const newKey = () => randomUUID();

// The staff token and the client that carries it. Module memory only: never
// persisted, never logged, dropped on sign-out and on any 401.
let client: SquarePosClient | null = null;
let stopWatching: (() => void) | null = null;
// The key of a refund whose outcome is unknown (network or Square outage),
// reused when staff retries the same refund so it is never sent twice.
let pendingRefund: { checkoutId: string; amountMinor: number | undefined; key: string } | null = null;
const RETRY_SAME_KEY = new Set(['network', 'square_unavailable', 'unknown']);

const asError = (error: unknown) =>
  error instanceof SquarePosRequestError ? error : new SquarePosRequestError('unknown', 0, error instanceof Error ? error.message : 'The request failed.');

function readToken(body: unknown): string | null {
  if (typeof body !== 'object' || body === null || !('token' in body)) return null;
  return typeof body.token === 'string' && body.token ? body.token : null;
}

function sessionEnded(state: RegisterState): boolean {
  return [state.error, state.cartError, state.saleError, state.catalogError].some((error) => error?.code === 'unauthorized');
}

export const usePosSession = create<PosSessionState>()((set, get) => ({
  register: null,
  problem: null,
  sales: [],
  salesStatus: 'idle',
  salesError: null,
  refundBusy: false,
  refundError: null,

  async signIn(baseUrl, email, password) {
    set({ problem: null });
    let response: Response;
    try {
      // Medusa's admin user auth: POST /auth/user/emailpass answers { token } (a JWT).
      response = await fetch(`${baseUrl}/auth/user/emailpass`, {
        method: 'POST',
        credentials: 'omit',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
    } catch {
      set({ problem: 'network' });
      return false;
    }
    if (response.status === 400 || response.status === 401) {
      set({ problem: 'bad_credentials' });
      return false;
    }
    const token = response.ok ? readToken(await response.json().catch(() => null)) : null;
    if (!token) {
      set({ problem: 'unknown' });
      return false;
    }
    const authorization = `Bearer ${token}`;
    client = createSquarePosClient({ baseUrl, credentials: 'omit', headers: () => ({ authorization }) });
    const register = createRegisterStore({ client, newKey, mobilePayments, registerId: usePosUi.getState().registerDraft.trim() || undefined });
    stopWatching?.();
    stopWatching = register.subscribe((state) => {
      if (sessionEnded(state)) get().signOut('session_ended');
    });
    set({ register, problem: null });
    return true;
  },

  signOut(problem) {
    stopWatching?.();
    stopWatching = null;
    client = null;
    pendingRefund = null;
    usePosUi.getState().reset();
    set({ register: null, problem: problem ?? null, sales: [], salesStatus: 'idle', salesError: null, refundBusy: false, refundError: null });
  },

  async loadSales() {
    const locationId = get().register?.getState().locationId;
    if (!client || !locationId) return;
    set({ salesStatus: 'loading', salesError: null });
    try {
      const reply = await client.checkouts({ square_location_id: locationId, limit: 25 });
      set({ sales: reply.checkouts, salesStatus: 'ready' });
    } catch (error) {
      const failure = asError(error);
      if (failure.code === 'unauthorized') get().signOut('session_ended');
      else set({ salesStatus: 'error', salesError: failure });
    }
  },

  async refund(checkoutId, input) {
    if (!client || get().refundBusy) return false;
    set({ refundBusy: true, refundError: null });
    const same = pendingRefund?.checkoutId === checkoutId && pendingRefund.amountMinor === input.amountMinor;
    const key = same && pendingRefund ? pendingRefund.key : newKey();
    pendingRefund = { checkoutId, amountMinor: input.amountMinor, key };
    try {
      await client.refund(checkoutId, {
        reason: input.reason,
        idempotency_key: key,
        ...(input.amountMinor === undefined ? {} : { amount_minor: input.amountMinor }),
        ...(input.registerId ? { register_id: input.registerId } : {}),
      });
      pendingRefund = null;
      set({ refundBusy: false });
      await get().loadSales();
      return true;
    } catch (error) {
      const failure = asError(error);
      if (!RETRY_SAME_KEY.has(failure.code)) pendingRefund = null;
      if (failure.code === 'unauthorized') get().signOut('session_ended');
      else set({ refundBusy: false, refundError: failure });
      return false;
    }
  },
}));
