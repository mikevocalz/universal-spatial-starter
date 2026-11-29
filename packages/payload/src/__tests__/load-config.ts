// Loads the real Payload config for tests, with a throwaway environment.
// Building the config connects to nothing; only `getPayload` does.
import type { SanitizedConfig } from 'payload';

/** Secrets for tests only, never used outside this process. */
export const TEST_ENV = {
  BETTER_AUTH_SECRET: 'atelier-test-only-better-auth-secret-0123456789',
  PAYLOAD_SECRET: 'atelier-test-only-payload-secret-0123456789',
  BETTER_AUTH_URL: 'http://localhost:3000',
} as const;

/** Applies {@link TEST_ENV} where the caller left a value unset. */
export function applyTestEnv(extra: Record<string, string> = {}): void {
  for (const [name, value] of Object.entries({ ...TEST_ENV, ...extra })) {
    if (process.env[name] === undefined || process.env[name] === '') process.env[name] = value;
  }
}

/** The built config, imported after {@link applyTestEnv}. */
export async function loadConfig(): Promise<SanitizedConfig> {
  applyTestEnv();
  const { default: config } = await import('../payload.config.ts');
  return await config;
}
