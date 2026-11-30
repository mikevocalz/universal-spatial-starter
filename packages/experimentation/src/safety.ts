// Flags and experiments change what people see. They never decide what
// someone may do or pay: entitlements come from verified billing state,
// authorization from the session, and prices from the catalog. Two type-level
// guards hold that line.

/** Key words that would make a flag read like a decision about access or money. */
export const FORBIDDEN_KEY_WORDS = [
  'price',
  'prices',
  'pricing',
  'cost',
  'entitle',
  'entitled',
  'entitlement',
  'entitlements',
  'billing',
  'plan',
  'plans',
  'tier',
  'tiers',
  'trial',
  'discount',
  'coupon',
  'promo',
  'unlock',
  'grant',
  'auth',
  'authz',
  'role',
  'roles',
  'admin',
  'permission',
  'permissions',
  'access',
  'paid',
  'free',
  'refund',
] as const;

export type ForbiddenKeyWord = (typeof FORBIDDEN_KEY_WORDS)[number];

/** The `_`-separated words of a key: `a_b_c` gives `'a' | 'b' | 'c'`. */
type KeyWords<K extends string> = K extends `${infer Head}_${infer Tail}` ? Head | KeyWords<Tail> : K;

/**
 * `K` when none of its words is a forbidden word, otherwise never, so
 * `defineExperiment('studio_plus_price_test', ...)` does not compile.
 * Whole words only: `room_planner_discovery` is fine, `annual_plan_hero` is not.
 */
export type SafeFlagKey<K extends string> = [Extract<KeyWords<K>, ForbiddenKeyWord>] extends [never] ? K : never;

/** The keys of a registry that fail SafeFlagKey. */
export type UnsafeKeys<R> = { [K in keyof R & string]: [SafeFlagKey<K>] extends [never] ? K : never }[keyof R & string];

/** Runtime twin of SafeFlagKey, plus the lower snake_case shape PostHog keys use here. */
export function isSafeFlagKey(key: string): boolean {
  if (!/^[a-z][a-z0-9_]{2,63}$/.test(key)) return false;
  const words = new Set<string>(FORBIDDEN_KEY_WORDS);
  return !key.split('_').some((word) => words.has(word));
}

declare const flagDerived: unique symbol;

/**
 * A value that came from a feature flag. Assignable wherever a plain `T` is
 * expected (rendering, layout), but not to `NotFlagDerived<T>`.
 */
export type FlagDerived<T> = T & { readonly [flagDerived]: true };

/**
 * Use on parameters that decide entitlements, authorization or prices:
 * a FlagDerived value passed there is a type error.
 *
 *   function priceFor(sku: string, currency: NotFlagDerived<string>) { ... }
 */
export type NotFlagDerived<T> = T & { readonly [flagDerived]?: never };
