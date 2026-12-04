// The Square merchant connection settings, shared by the Payload admin view
// (Integrations > Square) and the web account page (/account/square). Both
// call the same Better Auth endpoints under /payload-api/auth/square on their
// own origin with the signed-in session cookie; neither sees a token. The
// state lives in a Zustand store the screen owns (useInstanceStore), and the
// actions below are the only writers.
import type { SquareConfigCheck, SquareOrganizationHealth } from '../../auth/square/public-types.ts';
import type { SquarePublicStatus } from '../../auth/square/service.ts';

export type Organization = { id: string; name: string; role: 'owner' | 'admin' };
export type SquareOrganizations = { organizations: Organization[]; allowedScopes: string[] };
/** What the screens show for one business: GET /payload-api/auth/square/health. */
export type SquareSnapshot = SquareOrganizationHealth;
export type { SquareConfigCheck };

export const SQUARE_AUTH_BASE = '/payload-api/auth/square/';
export const basicSquareScope = 'MERCHANT_PROFILE_READ';

export const STATUS_LABEL: Readonly<Record<SquarePublicStatus['status'], string>> = {
  not_connected: 'Not connected',
  valid: 'Connected',
  expired: 'Expired',
  revoked: 'Revoked',
  disconnected: 'Disconnected',
  unknown: 'Status unavailable',
  reauthorization_required: 'Reconnect required',
};

export function hasSquareGrant(status: SquarePublicStatus): boolean {
  // Older server versions lack grantActive; use conservative status fallback.
  return status.grantActive ?? !['not_connected', 'disconnected', 'revoked'].includes(status.status);
}
export function initialSquareScopes(status: SquarePublicStatus): string[] {
  return [...new Set([basicSquareScope, ...(hasSquareGrant(status) ? status.scopes : [])])];
}
export function isSquareScopeLocked(status: SquarePublicStatus | undefined, scope: string): boolean {
  return scope === basicSquareScope || (!!status && hasSquareGrant(status) && status.scopes.includes(scope));
}

/** Do not navigate to arbitrary URLs supplied by a compromised response. */
export function squareAuthorizationDestination(value: string): string {
  const url = new URL(value);
  if (url.origin !== 'https://connect.squareupsandbox.com' || url.pathname !== '/oauth2/authorize' || url.username || url.password || url.hash) {
    throw new Error('Invalid Square Sandbox authorization destination.');
  }
  return url.href;
}

/** Where token renewal stands, from the server's health answer. */
export type RenewalKind = 'not_connected' | 'current' | 'due' | 'overdue' | 'failed' | 'expired' | 'reconnect';

export function renewalKind(health: SquareOrganizationHealth | undefined): RenewalKind {
  const status = health?.connection;
  if (!health || !status || !hasSquareGrant(status)) return 'not_connected';
  if (status.status === 'reauthorization_required' || status.status === 'revoked') return 'reconnect';
  if (status.status === 'expired') return 'expired';
  const { renewal } = health;
  // A failure after the last success means the scheduler's last try did not work.
  if (renewal.lastFailureAt && (!renewal.lastRenewedAt || renewal.lastFailureAt > renewal.lastRenewedAt)) return 'failed';
  return renewal.status ?? 'current';
}

export const RENEWAL_LABEL: Readonly<Record<RenewalKind, string>> = {
  not_connected: 'No token. Connect Square first.',
  current: 'Renews automatically before it expires.',
  due: 'Renewal is due. The renewal job runs every hour.',
  overdue: 'Renewal is overdue. Renew now, or check the renewal job.',
  failed: 'The last renewal failed. Renew now; reconnect if it fails again.',
  expired: 'Expired. Renew now, or reconnect if renewal fails.',
  reconnect: 'Square needs a new authorization. Reconnect.',
};

/** One row per permission this host may request or Square granted. */
export type ScopeRow = { scope: string; granted: boolean; required: boolean };

export function scopeRows(allowed: readonly string[], health: SquareOrganizationHealth | undefined): ScopeRow[] {
  const status = health?.connection;
  const granted = new Set(status && hasSquareGrant(status) ? health.scopes.granted : []);
  const all = [...new Set([basicSquareScope, ...allowed, ...(health?.scopes.allowed ?? []), ...granted])];
  return all.map((scope) => ({ scope, granted: granted.has(scope), required: scope === basicSquareScope }));
}

/** Settings the server checked, problems first. Never carries a value. */
export function configProblems(checks: readonly SquareConfigCheck[]): SquareConfigCheck[] {
  return checks.filter((check) => !check.present || !check.valid);
}

export class SquareSettingsError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(status === 401 ? 'Sign in to manage your Square connection.'
      : status === 403 ? 'You do not have permission to manage this business.'
        : status === 404 ? 'Square is not enabled on this host.'
          : status === 429 ? 'Too many requests. Wait a minute and try again.'
            : 'Square could not complete the request. Try again.');
    this.status = status;
  }
}

export interface SquareSettingsApi {
  organizations(signal?: AbortSignal): Promise<SquareOrganizations>;
  snapshot(organizationId: string, signal?: AbortSignal): Promise<SquareSnapshot>;
  connect(organizationId: string, scopes: string[]): Promise<string>;
  change(action: 'refresh' | 'disconnect', organizationId: string): Promise<void>;
}

export function createSquareSettingsApi(run: typeof fetch = fetch, base: string = SQUARE_AUTH_BASE): SquareSettingsApi {
  async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const response = await run(base + path, {
      credentials: 'same-origin', cache: 'no-store',
      ...(signal ? { signal } : {}),
      ...(body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new SquareSettingsError(response.status);
    return await response.json() as T;
  }
  return {
    organizations: (signal) => request<SquareOrganizations>('organizations', undefined, signal),
    snapshot: (organizationId, signal) =>
      request<SquareOrganizationHealth>('health?' + new URLSearchParams({ organizationId }), undefined, signal),
    async connect(organizationId, scopes) {
      const result = await request<{ authorizationURL: string }>('connect', { organizationId, scopes });
      return squareAuthorizationDestination(result.authorizationURL);
    },
    async change(action, organizationId) {
      await request<unknown>(action, { organizationId });
    },
  };
}

// ------------------------------------------------------------------ screen state

export interface SquareSettingsState {
  readonly access: SquareOrganizations | undefined;
  readonly selected: string;
  readonly snapshot: { id: string; value: SquareSnapshot } | undefined;
  readonly scopes: string[];
  readonly error: string | undefined;
  readonly busy: boolean;
  readonly confirm: boolean;
}

/** The part of a Zustand store the actions use; `useInstanceStore` returns one. */
export interface SettingsStore {
  getState(): SquareSettingsState;
  setState(partial: Partial<SquareSettingsState>): void;
}

export const initialSquareSettings = (): SquareSettingsState => ({
  access: undefined, selected: '', snapshot: undefined, scopes: [basicSquareScope], error: undefined, busy: false, confirm: false,
});

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'Square could not complete the request.';
}

/** Remembers the chosen business for this tab only. Storage can be missing (private mode); then nothing is remembered. */
export interface SelectionMemory { read(): string; write(id: string): void }

export function squareSettingsActions(store: SettingsStore, api: SquareSettingsApi, memory?: SelectionMemory) {
  let snapshotAbort: AbortController | undefined;

  async function loadSnapshot(id: string) {
    snapshotAbort?.abort();
    const abort = new AbortController();
    snapshotAbort = abort;
    try {
      const value = await api.snapshot(id, abort.signal);
      if (abort.signal.aborted || store.getState().selected !== id) return;
      store.setState({ snapshot: { id, value }, scopes: initialSquareScopes(value.connection) });
    } catch (cause) {
      if (!abort.signal.aborted) store.setState({ error: message(cause) });
    }
  }

  return {
    async load(signal?: AbortSignal) {
      try {
        const access = await api.organizations(signal);
        if (signal?.aborted) return;
        const previous = memory?.read() ?? '';
        const selected = access.organizations.some((org) => org.id === previous) ? previous : access.organizations[0]?.id ?? '';
        store.setState({ access, selected });
        if (selected) await loadSnapshot(selected);
      } catch (cause) {
        if (!signal?.aborted) store.setState({ error: message(cause) });
      }
    },
    async choose(id: string) {
      store.setState({ error: undefined, snapshot: undefined, selected: id });
      memory?.write(id);
      await loadSnapshot(id);
    },
    async check() {
      const { selected } = store.getState();
      if (!selected) return;
      store.setState({ error: undefined, snapshot: undefined });
      await loadSnapshot(selected);
    },
    toggleScope(scope: string, checked: boolean) {
      const { scopes } = store.getState();
      store.setState({ scopes: checked ? [...new Set([...scopes, scope])] : scopes.filter((value) => value !== scope) });
    },
    /** Returns the Square consent URL to open, or undefined when the request failed. */
    async connect(): Promise<string | undefined> {
      const { selected, access, scopes, busy } = store.getState();
      if (!selected || busy) return undefined;
      store.setState({ busy: true, error: undefined });
      try {
        return await api.connect(selected, scopes.filter((scope) => access?.allowedScopes.includes(scope) || scope === basicSquareScope));
      } catch (cause) {
        store.setState({ error: message(cause), busy: false });
        return undefined;
      }
    },
    async renew() {
      const { selected, busy } = store.getState();
      if (!selected || busy) return;
      store.setState({ busy: true, error: undefined });
      try {
        await api.change('refresh', selected);
        store.setState({ snapshot: undefined });
        await loadSnapshot(selected);
      } catch (cause) {
        store.setState({ error: message(cause) });
      } finally {
        store.setState({ busy: false });
      }
    },
    /** Throws on failure so the confirmation dialog can keep itself open and show the error. */
    async disconnect() {
      const { selected } = store.getState();
      if (!selected) return;
      store.setState({ busy: true, error: undefined });
      try {
        await api.change('disconnect', selected);
        store.setState({ snapshot: undefined, confirm: false });
        await loadSnapshot(selected);
      } finally {
        store.setState({ busy: false });
      }
    },
    setConfirm(open: boolean) {
      store.setState({ confirm: open });
    },
  };
}

export type SquareSettingsActions = ReturnType<typeof squareSettingsActions>;
