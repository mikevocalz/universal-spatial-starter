import { isBusinessModule, isIndustry, resolveBusinessProfile, type BusinessModule, type Industry } from './capabilities.ts';

/** An AI proposal is data, not authorization to configure or deploy a business. */
export const BUSINESS_MODES = ['medusa-first', 'square-first', 'hybrid'] as const;
export type BusinessMode = (typeof BUSINESS_MODES)[number];
export const BUSINESS_DOMAINS = ['catalog', 'inventory', 'orders', 'payments', 'customers', 'appointments', 'locations', 'team', 'labor', 'loyalty', 'giftCards', 'subscriptions', 'invoices', 'vendors'] as const;
export type BusinessDomain = (typeof BUSINESS_DOMAINS)[number];
export type Owner = 'medusa' | 'square' | 'payload';
export type Ownership = Readonly<Record<BusinessDomain, Owner>>;
const internal: Ownership = {
  catalog: 'medusa', inventory: 'medusa', orders: 'medusa', payments: 'medusa',
  customers: 'payload', appointments: 'payload', locations: 'medusa', team: 'payload',
  labor: 'payload', loyalty: 'medusa', giftCards: 'medusa', subscriptions: 'medusa',
  invoices: 'medusa', vendors: 'medusa',
};
const square: Ownership = {
  catalog: 'square', inventory: 'square', orders: 'square', payments: 'square',
  customers: 'square', appointments: 'square', locations: 'square', team: 'square',
  labor: 'square', loyalty: 'square', giftCards: 'square', subscriptions: 'square',
  invoices: 'square', vendors: 'square',
};
const allowedOwners: Readonly<Record<BusinessDomain, readonly Owner[]>> = Object.fromEntries(
  BUSINESS_DOMAINS.map((domain) => [domain, [internal[domain], 'square']]),
) as Record<BusinessDomain, readonly Owner[]>;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function strictKeys(value: Record<string, unknown>, allowed: readonly string[]) {
  if (Object.keys(value).some((key) => !allowed.includes(key))) throw new Error('Unknown adaptation field');
}
function nonempty(value: unknown, name: string, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new Error('Invalid ' + name);
  return value.trim();
}
function modules(value: unknown): BusinessModule[] {
  if (!Array.isArray(value) || value.length > 20 || !value.every(isBusinessModule)) throw new Error('Invalid modules');
  if (new Set(value).size !== value.length) throw new Error('Duplicate modules');
  return value;
}
function mode(value: unknown): value is BusinessMode {
  return value === 'medusa-first' || value === 'square-first' || value === 'hybrid';
}
function color(value: unknown): string {
  if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) throw new Error('Invalid brand color');
  return value.toLowerCase();
}

export type AdaptationProposal = {
  readonly version: 1;
  readonly slug: string;
  readonly industry: Industry;
  readonly mode: BusinessMode;
  readonly brand: { readonly name: string; readonly primaryColor: string; readonly accentColor: string };
  readonly enable: readonly BusinessModule[];
  readonly disable: readonly BusinessModule[];
  readonly ownership: Ownership;
  readonly status: 'requires-review';
};

/** Parse untrusted structured output. No credentials, code, URLs, roles, arbitrary routes or DB mutations. */
export function parseAdaptation(value: unknown): AdaptationProposal {
  if (!record(value)) throw new Error('Invalid adaptation');
  strictKeys(value, ['version', 'slug', 'industry', 'mode', 'brand', 'enable', 'disable', 'ownership']);
  if (value.version !== 1 || !isIndustry(value.industry) || !mode(value.mode)) throw new Error('Invalid version, industry or mode');
  if (!record(value.brand)) throw new Error('Invalid brand');
  strictKeys(value.brand, ['name', 'primaryColor', 'accentColor']);
  const slug = nonempty(value.slug, 'slug', 63);
  const enable = modules(value.enable);
  const disable = modules(value.disable);
  resolveBusinessProfile({ slug, industry: value.industry, enable: enable.join(','), disable: disable.join(',') });
  const ownership: Record<BusinessDomain, Owner> = { ...(value.mode === 'square-first' ? square : internal) };
  if (value.mode === 'hybrid') {
    if (!record(value.ownership)) throw new Error('Hybrid requires explicit ownership for each domain');
    strictKeys(value.ownership, BUSINESS_DOMAINS);
    for (const domain of BUSINESS_DOMAINS) {
      const owner = value.ownership[domain];
      if (owner !== 'square' && owner !== 'medusa' && owner !== 'payload') throw new Error('Missing owner: ' + domain);
      if (!allowedOwners[domain].includes(owner)) throw new Error('Invalid owner: ' + domain);
      ownership[domain] = owner;
    }
    if (!Object.values(ownership).includes('square') || Object.values(ownership).every((owner) => owner === 'square')) throw new Error('Hybrid requires Square and internal ownership');
  } else if (value.ownership !== undefined) {
    throw new Error('Only hybrid accepts ownership overrides');
  }
  // An order cannot be independently charged or stock-decremented by another engine.
  if (ownership.catalog !== ownership.inventory || ownership.orders !== ownership.payments || ownership.catalog !== ownership.orders) {
    throw new Error('Catalog, inventory, orders and payments must share an authority until a reconciliation workflow is verified');
  }
  return {
    version: 1, slug, industry: value.industry, mode: value.mode,
    brand: { name: nonempty(value.brand.name, 'brand name', 100), primaryColor: color(value.brand.primaryColor), accentColor: color(value.brand.accentColor) },
    enable, disable, ownership, status: 'requires-review',
  };
}

/** Existing deployment variables only; deliberately does not apply ownership or branding. */
export function proposedBusinessSettings(proposal: AdaptationProposal) {
  return {
    BUSINESS_SLUG: proposal.slug,
    BUSINESS_INDUSTRY: proposal.industry,
    BUSINESS_ENABLE: proposal.enable.join(','),
    BUSINESS_DISABLE: proposal.disable.join(','),
  };
}
