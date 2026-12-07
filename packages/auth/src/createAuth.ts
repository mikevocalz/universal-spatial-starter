import type { passkeyClient } from '@better-auth/passkey/client';
import { createAuthClient } from 'better-auth/react';
import { AuthError } from './AuthError.ts';
import type { AuthDataResult, AuthResult } from './AuthResult.ts';
import { AUTH_BASE_PATH } from './paths.ts';
import type { PasskeyAuthenticator, PasskeySummary } from './passkey.ts';
import { authenticatorFailure, toPasskeySummaries } from './passkey.ts';
import type { SignInRequest } from './SignInRequest.ts';
import type { SignUpRequest } from './SignUpRequest.ts';
import { thrownToAuthResult, toAuthError, toAuthResult, type ClientError } from './toAuthResult.ts';

/** Options for {@link createAuthCore}. */
export interface CreateAuthOptions {
  /** Origin of the host that serves `/payload-api/auth`, for example `https://atelier.example`. */
  baseURL: string;
  /**
   * Native only (docs/AUTH-CONTRACT.md, "Sessions"): the server's
   * `bearer` plugin answers a sign-in with a `set-auth-token` header; the
   * token is kept here and sent as `Authorization: Bearer`. The app backs it
   * with SecureStore. This package never imports a native module itself, so
   * Node tests and the web bundle can load it. Web leaves it unset and uses
   * the HttpOnly cookie.
   */
  tokenStore?: SessionTokenStore;
  /**
   * Native only: the Origin to send (`spatialstarter://`). React Native sets
   * none, and Better Auth refuses a request that carries credentials without one.
   */
  appOrigin?: string;
  /**
   * Native only: the platform passkey sheet. Without it, passkey calls use
   * the browser's own WebAuthn through `@better-auth/passkey/client`.
   */
  passkeyAuthenticator?: PasskeyAuthenticator;
}

/** Where native keeps the session token. Reads may be synchronous or not. */
export interface SessionTokenStore {
  get(): string | null | Promise<string | null>;
  set(token: string): void | Promise<void>;
  clear(): void | Promise<void>;
}

/** The signed-in person, as the screens need them. */
export interface SessionUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly emailVerified: boolean;
}

type BrowserPasskeyPlugin = ReturnType<typeof passkeyClient>;

function buildClient(
  baseURL: string,
  tokenStore: SessionTokenStore | undefined,
  appOrigin: string | undefined,
  onToken: () => void,
  browserPasskey?: BrowserPasskeyPlugin,
) {
  return createAuthClient({
    baseURL: `${baseURL.replace(/\/$/, '')}${AUTH_BASE_PATH}`,
    plugins: browserPasskey ? [browserPasskey] : [],
    fetchOptions: {
      ...(appOrigin === undefined ? {} : { headers: { origin: appOrigin } }),
      ...(tokenStore === undefined
        ? {}
        : {
            // The bearer token is the only credential on native. `omit` keeps
            // React Native's shared cookie jar out of it, so a sign-out that
            // never reached the server leaves no session cookie behind.
            credentials: 'omit' as const,
            auth: { type: 'Bearer' as const, token: async () => (await tokenStore.get()) ?? undefined },
            onSuccess: async (context: { response: Response }) => {
              const token = context.response.headers.get('set-auth-token');
              if (!token) return;
              await tokenStore.set(token);
              // Better Auth refetches the session off the same response; that
              // request can leave before the token is stored. Ask again now.
              onToken();
            },
          }),
    },
  });
}

type Client = ReturnType<typeof buildClient>;
type FetchReply = { data: unknown; error: ClientError | null };

/** `$fetch` with `throw: false`, typed loosely: the passkey and session routes return JSON we read field by field. */
interface CallInit {
  method: 'GET' | 'POST';
  body?: unknown;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  /** Receives the reply's cookies as a `cookie` header value (`name=value; ...`). */
  onCookies?: (cookie: string) => void;
}

/** `name=value` pairs from a Set-Cookie header, which fetch joins with commas. */
export function cookiePairs(setCookie: string | null): string {
  if (!setCookie) return '';
  return setCookie
    .split(/,(?=\s*[^;,=\s]+=)/)
    .map((part) => part.split(';')[0]?.trim() ?? '')
    .filter((pair) => pair.includes('='))
    .join('; ');
}

/** `$fetch` with `throw: false`, typed loosely: the passkey and session routes return JSON we read field by field. */
async function call(client: Client, path: string, { onCookies, ...init }: CallInit): Promise<FetchReply> {
  try {
    return (await client.$fetch(path, {
      ...init,
      throw: false,
      ...(onCookies === undefined ? {} : { onResponse: (context: { response: Response }) => onCookies(cookiePairs(context.response.headers.get('set-cookie'))) }),
    })) as FetchReply;
  } catch (thrown) {
    const failed = thrownToAuthResult(thrown);
    return { data: null, error: failed.ok ? null : { code: failed.error.code, message: failed.error.message, status: 0, statusText: '' } };
  }
}

/**
 * The auth surface the apps import. Apps never import Better Auth directly.
 * Every call resolves to an `AuthResult`; none throws on an auth failure.
 */
export function createAuthCore(
  { baseURL, tokenStore, appOrigin, passkeyAuthenticator }: CreateAuthOptions,
  browserPasskey?: BrowserPasskeyPlugin,
) {
  const client = buildClient(baseURL, tokenStore, appOrigin, () => client.$store.notify('$sessionSignal'), browserPasskey);

  /** Native passkey sign-in: options from the server, the platform sheet, then verification. */
  async function nativePasskeySignIn(authenticator: PasskeyAuthenticator): Promise<AuthResult> {
    // Native sends no cookies (credentials: 'omit'), but the passkey plugin
    // keeps the challenge in a signed cookie on the options reply and reads
    // it back on verification. It is carried by hand from one to the other.
    let challenge = '';
    const options = await call(client, '/passkey/generate-authenticate-options', { method: 'GET', onCookies: (c) => (challenge = c) });
    if (options.error !== null || options.data === null) return toAuthResult({ error: options.error ?? missingReply() });
    let response: Record<string, unknown>;
    try {
      response = await authenticator.get(options.data as Record<string, unknown>);
    } catch (thrown) {
      return { ok: false, error: authenticatorFailure(thrown) };
    }
    const { clientExtensionResults: _ignored, ...body } = response;
    const verified = await call(client, '/passkey/verify-authentication', { method: 'POST', body: { response: body }, ...(challenge === '' ? {} : { headers: { cookie: challenge } }) });
    if (verified.error === null) client.$store.notify('$sessionSignal');
    return toAuthResult(verified);
  }

  async function nativeAddPasskey(authenticator: PasskeyAuthenticator, name: string | undefined): Promise<AuthResult> {
    let challenge = '';
    const options = await call(client, '/passkey/generate-register-options', { method: 'GET', onCookies: (c) => (challenge = c), ...(name === undefined ? {} : { query: { name } }) });
    if (options.error !== null || options.data === null) return toAuthResult({ error: options.error ?? missingReply() });
    let response: Record<string, unknown>;
    try {
      response = await authenticator.create(options.data as Record<string, unknown>);
    } catch (thrown) {
      return { ok: false, error: authenticatorFailure(thrown) };
    }
    const { clientExtensionResults: _ignored, ...body } = response;
    return toAuthResult(
      await call(client, '/passkey/verify-registration', {
        method: 'POST',
        body: { response: body, ...(name === undefined ? {} : { name }) },
        ...(challenge === '' ? {} : { headers: { cookie: challenge } }),
      }),
    );
  }

  async function signIn(request: SignInRequest): Promise<AuthResult> {
    try {
      switch (request.method) {
        case 'email':
          return toAuthResult(await client.signIn.email({ email: request.email, password: request.password, rememberMe: request.rememberMe ?? true }));
        case 'passkey':
          if (passkeyAuthenticator) return nativePasskeySignIn(passkeyAuthenticator);
          return browserPasskey ? toAuthResult(await client.signIn.passkey()) : noPasskeyAuthenticator();
        case 'social':
          return toAuthResult(
            await client.signIn.social({
              provider: request.provider,
              callbackURL: request.callbackURL,
              ...(request.errorCallbackURL === undefined ? {} : { errorCallbackURL: request.errorCallbackURL }),
            }),
          );
        case 'id-token':
          return toAuthResult(
            await client.signIn.social({
              provider: request.provider,
              idToken: {
                token: request.token,
                ...(request.nonce === undefined ? {} : { nonce: request.nonce }),
                ...(request.accessToken === undefined ? {} : { accessToken: request.accessToken }),
                ...(request.name === undefined ? {} : { user: { name: request.name } }),
              },
            }),
          );
        default: {
          const unreachable: never = request;
          return unreachable;
        }
      }
    } catch (thrown) {
      return thrownToAuthResult(thrown);
    }
  }

  async function signUp(request: SignUpRequest): Promise<AuthResult> {
    try {
      return toAuthResult(
        await client.signUp.email({
          email: request.email,
          password: request.password,
          name: request.name,
          ...(request.profilePhone === undefined ? {} : { profilePhone: request.profilePhone }),
          ...(request.callbackURL === undefined ? {} : { callbackURL: request.callbackURL }),
        }),
      );
    } catch (thrown) {
      return thrownToAuthResult(thrown);
    }
  }

  /**
   * Signs out on the server, then forgets the native token. The token is
   * dropped even when the server call fails: a device the person signed out
   * of must not keep acting for them.
   */
  async function signOut(): Promise<AuthResult> {
    let result: AuthResult;
    try {
      result = toAuthResult(await client.signOut());
    } catch (thrown) {
      result = thrownToAuthResult(thrown);
    }
    if (tokenStore) {
      await tokenStore.clear();
      if (!result.ok) client.$store.notify('$sessionSignal');
    }
    return result;
  }

  /**
   * "Forgot password": the server answers the same way whether or not the
   * address has an account, so the screen always shows the same sent state.
   * `redirectTo` is the absolute reset screen URL; the mail links there with `?token=`.
   */
  async function requestPasswordReset(email: string, redirectTo: string): Promise<AuthResult> {
    try {
      return toAuthResult(await client.requestPasswordReset({ email, redirectTo }));
    } catch (thrown) {
      return thrownToAuthResult(thrown);
    }
  }

  /** Sets a new password with the token from the reset mail. Tokens are single use and expire. */
  async function resetPassword(newPassword: string, token: string): Promise<AuthResult> {
    try {
      return toAuthResult(await client.resetPassword({ newPassword, token }));
    } catch (thrown) {
      return thrownToAuthResult(thrown);
    }
  }

  /** Sends the verification mail again. The server throttles it. */
  async function resendVerification(email: string, callbackURL: string): Promise<AuthResult> {
    try {
      return toAuthResult(await client.sendVerificationEmail({ email, callbackURL }));
    } catch (thrown) {
      return thrownToAuthResult(thrown);
    }
  }

  /** Registers a passkey for the signed-in person. */
  async function addPasskey(name?: string): Promise<AuthResult> {
    try {
      if (passkeyAuthenticator) return await nativeAddPasskey(passkeyAuthenticator, name);
      return browserPasskey
        ? toAuthResult(await client.passkey.addPasskey(name === undefined ? undefined : { name }))
        : noPasskeyAuthenticator();
    } catch (thrown) {
      return thrownToAuthResult(thrown);
    }
  }

  /** The signed-in person's passkeys (`/passkey/list-user-passkeys`). */
  async function listPasskeys(): Promise<AuthDataResult<PasskeySummary[]>> {
    const reply = await call(client, '/passkey/list-user-passkeys', { method: 'GET' });
    if (reply.error !== null) return { ok: false, error: toAuthError(reply.error) };
    return { ok: true, data: toPasskeySummaries(reply.data) };
  }

  /**
   * Headers that carry the session on a call outside Better Auth's client
   * (the bag merge): `Authorization` and `Origin` on native. Web returns none;
   * the browser sends the HttpOnly cookie itself.
   */
  async function sessionHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {};
    if (appOrigin !== undefined) headers.origin = appOrigin;
    const token = tokenStore ? await tokenStore.get() : null;
    if (token) headers.authorization = `Bearer ${token}`;
    return headers;
  }

  /**
   * A short-lived session JWT from `GET /payload-api/auth/token`
   * (docs/AUTH-CONTRACT.md, "Session JWT"): what Medusa takes to sign the person in
   * (prompt 3 M2, ./commerce.ts). Fails when signed out.
   */
  async function sessionJwt(): Promise<AuthDataResult<string>> {
    const reply = await call(client, '/token', { method: 'GET' });
    if (reply.error !== null) return { ok: false, error: toAuthError(reply.error) };
    const token = (reply.data as { token?: unknown } | null)?.token;
    return typeof token === 'string' && token !== '' ? { ok: true, data: token } : { ok: false, error: toAuthError(missingReply()) };
  }

  /** React hook: the current session. `user` is `null` when signed out. */
  function useSession(): { user: SessionUser | null; isPending: boolean; error: AuthError | null; refetch: () => void } {
    // Server render (Next): no session to read, and apps/web loads better-auth
    // as a server-external package, whose React is not the one rendering the
    // page, so its hook cannot run there. The page renders "pending" and the
    // browser reads the session after hydration. `window` never changes
    // within one environment, so the hook order is stable.
    if (typeof window === 'undefined') return SERVER_SESSION;
    const state = client.useSession();
    const raw = state.data?.user;
    const user: SessionUser | null =
      raw == null ? null : { id: String(raw.id), email: raw.email, name: raw.name, emailVerified: raw.emailVerified === true };
    const error = state.error == null ? null : toAuthError(state.error as ClientError);
    return { user, isPending: state.isPending, error, refetch: () => void state.refetch() };
  }

  return {
    signIn,
    signUp,
    signOut,
    requestPasswordReset,
    resetPassword,
    resendVerification,
    addPasskey,
    listPasskeys,
    sessionHeaders,
    sessionJwt,
    useSession,
  };
}

const SERVER_SESSION = { user: null, isPending: true, error: null, refetch: () => undefined } as const;

function noPasskeyAuthenticator(): AuthResult {
  return { ok: false, error: new AuthError('PASSKEY_UNAVAILABLE', 'Passkeys are unavailable on this device', 0) };
}

function missingReply(): ClientError {
  return { code: 'UNKNOWN', message: 'The server sent no options', status: 500, statusText: 'Internal Server Error' };
}

/** The object {@link createAuthCore} returns. */
export type Auth = ReturnType<typeof createAuthCore>;

