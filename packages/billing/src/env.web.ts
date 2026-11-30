// Next inlines NEXT_PUBLIC_* at build time when the full name is written out.
export interface RevenueCatKeySource {
  readonly key: string | undefined;
  /** The variable name, for the dev warning. Never the value. */
  readonly envVar: string;
}

export function revenueCatKey(): RevenueCatKeySource {
  return { key: process.env.NEXT_PUBLIC_REVENUECAT_WEB_API_KEY, envVar: 'NEXT_PUBLIC_REVENUECAT_WEB_API_KEY' };
}
