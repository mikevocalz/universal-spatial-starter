// Turns the PostHog env vars into a config the client can trust. The values
// come from NEXT_PUBLIC_* / EXPO_PUBLIC_* (read with literal names in the
// platform files so the bundlers inline them).

/** PostHog Cloud US ingestion host, PostHog's documented default. */
export const DEFAULT_HOST = 'https://us.i.posthog.com';

export type AnalyticsConfig =
  | { readonly status: 'unconfigured'; readonly reason: string }
  | { readonly status: 'error'; readonly reason: string }
  | {
      readonly status: 'configured';
      readonly key: string;
      readonly host: string;
      /** Unset consent counts as denied (opt-in). False: unset counts as granted (opt-out). */
      readonly consentRequired: boolean;
    };

export interface AnalyticsEnv {
  readonly key?: string | undefined;
  readonly host?: string | undefined;
  /** `*_ANALYTICS_CONSENT_REQUIRED`; anything but `false` keeps opt-in. */
  readonly consentRequired?: string | undefined;
}

export function resolveAnalyticsConfig(env: AnalyticsEnv): AnalyticsConfig {
  const key = env.key?.trim();
  if (!key) return { status: 'unconfigured', reason: 'no PostHog project key is set' };
  // A personal API key (phx_) can read and change the whole PostHog
  // organisation. It must never ship in a client bundle.
  if (key.startsWith('phx_')) return { status: 'error', reason: 'the key is a personal API key (phx_); use the project key (phc_)' };
  const host = (env.host?.trim() || DEFAULT_HOST).replace(/\/+$/, '');
  let url: URL;
  try {
    url = new URL(host);
  } catch {
    return { status: 'error', reason: `the PostHog host "${host}" is not a URL` };
  }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    return { status: 'error', reason: 'the PostHog host must use https' };
  }
  return { status: 'configured', key, host, consentRequired: env.consentRequired?.trim().toLowerCase() !== 'false' };
}
