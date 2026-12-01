import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';

export type SquareEnvironment = 'sandbox' | 'production';
export type SquareOAuthConfig = { environment: SquareEnvironment; clientId: string; clientSecret: string };
const origins: Record<SquareEnvironment, string> = {
  sandbox: 'https://connect.squareupsandbox.com',
  production: 'https://connect.squareup.com',
};
export const squareReadScopes = ['MERCHANT_PROFILE_READ', 'ITEMS_READ', 'INVENTORY_READ', 'ORDERS_READ'] as const;

export function newSquareState(): string {
  return randomBytes(32).toString('base64url');
}

export function squareStateDigest(state: string): string {
  return createHash('sha256').update(state).digest('hex');
}

export function squareAuthorizationURL(config: SquareOAuthConfig, state: string): string {
  const url = new URL('/oauth2/authorize', origins[config.environment]);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    scope: squareReadScopes.join(' '),
    session: 'false',
    state,
  }).toString();
  return url.toString();
}

const tokenSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  merchant_id: z.string().min(1),
  expires_at: z.iso.datetime({ offset: true }),
});
export type SquareToken = z.infer<typeof tokenSchema>;

/** Server-only. Never return a token or provider error body to the client. */
export async function exchangeSquareCode(
  config: SquareOAuthConfig, code: string, request: typeof fetch = fetch,
): Promise<SquareToken> {
  const response = await request(new URL('/oauth2/token', origins[config.environment]), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Square-Version': '2026-11-18' },
    body: JSON.stringify({
      client_id: config.clientId, client_secret: config.clientSecret,
      code, grant_type: 'authorization_code',
    }),
    redirect: 'error', signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('Square token exchange failed');
  const result = tokenSchema.safeParse(await response.json());
  if (!result.success) throw new Error('Invalid Square token response');
  return result.data;
}
