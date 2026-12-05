/**
 * Business capabilities: the optional modules a storefront deployment runs,
 * the industry templates that preset them, and the one function that turns a
 * deployment's settings into a profile.
 *
 * One deployment serves one business, with its own Payload and Medusa
 * databases (docs/BUSINESS-PROFILES.md). Every surface reads the same profile:
 * Payload denies a disabled module's collections and endpoints, the web routes
 * answer 404, the native stacks guard their screens, and the navigation
 * registry leaves the module's entries out. The profile comes from deployment
 * settings, never from a request, so a caller cannot choose another business.
 *
 * Catalog, bag, checkout, orders and accounts are the commerce core and are
 * always on; only the modules below can be switched.
 *
 * Imported by Node (`node --test`, Payload's config), Metro, Next and Medusa
 * (the kitchen gate in apps/medusa/src/modules/restaurant/feature.ts), so it
 * imports nothing.
 */

/** Optional modules, in display order. */
export const BUSINESS_MODULES = [
  'wishlist',
  'showroom',
  'spaces',
  'configurator',
  'ar',
  'inbox',
  'consultations',
  'membership',
  'delivery-tracking',
  'returns',
  'kitchen',
] as const;

export type BusinessModule = (typeof BUSINESS_MODULES)[number];

/** What each module needs on before it can be enabled. */
export const MODULE_PREREQUISITES: Readonly<Record<BusinessModule, readonly BusinessModule[]>> = {
  wishlist: [],
  showroom: [],
  spaces: [],
  configurator: [],
  ar: [],
  inbox: [],
  // A booked slot opens a conversation with the advisor.
  consultations: ['inbox'],
  // Studio+ unlocks unlimited room projects and room export.
  membership: ['spaces'],
  'delivery-tracking': [],
  returns: [],
  kitchen: [],
};

export const INDUSTRIES = ['furniture', 'restaurant', 'apparel', 'grocery', 'education', 'services', 'wholesale', 'digital'] as const;

export type Industry = (typeof INDUSTRIES)[number];

export interface IndustryTemplate {
  readonly label: string;
  /** Modules on by default; `BUSINESS_ENABLE` and `BUSINESS_DISABLE` adjust them. */
  readonly modules: readonly BusinessModule[];
}

/**
 * Starting points per industry. Furniture is the ATELIER demo and keeps every
 * module except `kitchen`, the menu, kitchen display and pickup that only food
 * businesses run.
 */
export const INDUSTRY_TEMPLATES: Readonly<Record<Industry, IndustryTemplate>> = {
  furniture: { label: 'Furniture and interiors', modules: BUSINESS_MODULES.filter((module) => module !== 'kitchen') },
  restaurant: { label: 'Restaurant', modules: ['wishlist', 'inbox', 'delivery-tracking', 'kitchen'] },
  apparel: { label: 'Apparel', modules: ['wishlist', 'inbox', 'delivery-tracking', 'returns'] },
  grocery: { label: 'Grocery', modules: ['wishlist', 'inbox', 'delivery-tracking', 'kitchen'] },
  education: { label: 'Education', modules: ['inbox', 'consultations'] },
  services: { label: 'Services', modules: ['inbox', 'consultations'] },
  wholesale: { label: 'Wholesale', modules: ['wishlist', 'inbox', 'consultations', 'delivery-tracking', 'returns'] },
  digital: { label: 'Digital goods', modules: ['wishlist', 'inbox'] },
};

/** The business a deployment serves. */
export interface BusinessProfile {
  /** Lowercase slug, unique per business; the database ownership marker records it. */
  readonly slug: string;
  readonly industry: Industry;
  /** Enabled optional modules, in {@link BUSINESS_MODULES} order. */
  readonly modules: readonly BusinessModule[];
}

/**
 * Raw deployment settings, as read from `BUSINESS_SLUG`, `BUSINESS_INDUSTRY`,
 * `BUSINESS_ENABLE` and `BUSINESS_DISABLE`. Unset or blank means the default.
 */
export interface BusinessSettings {
  readonly slug?: string | undefined;
  readonly industry?: string | undefined;
  /** Comma-separated modules to add to the template. */
  readonly enable?: string | undefined;
  /** Comma-separated modules to remove from the template. */
  readonly disable?: string | undefined;
}

/** Without settings a deployment is the ATELIER furniture demo. */
export const DEFAULT_BUSINESS_SLUG = 'atelier';
export const DEFAULT_INDUSTRY: Industry = 'furniture';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function blank(value: string | undefined): string | undefined {
  return value === undefined || value.trim() === '' ? undefined : value.trim();
}

export function isBusinessModule(value: unknown): value is BusinessModule {
  return typeof value === 'string' && (BUSINESS_MODULES as readonly string[]).includes(value);
}

export function isIndustry(value: unknown): value is Industry {
  return typeof value === 'string' && (INDUSTRIES as readonly string[]).includes(value);
}

function moduleList(raw: string | undefined, name: string): BusinessModule[] {
  const value = blank(raw);
  if (value === undefined) return [];
  return value.split(',').map((part) => {
    const module = part.trim();
    if (!isBusinessModule(module)) throw new Error(`${name} lists "${module}", which is not a module. Modules: ${BUSINESS_MODULES.join(', ')}.`);
    return module;
  });
}

/** Unmet prerequisites in a module set; an empty list means the set is valid. */
export function modulePrerequisiteProblems(modules: readonly BusinessModule[]): string[] {
  const on = new Set(modules);
  return BUSINESS_MODULES.filter((module) => on.has(module)).flatMap((module) =>
    MODULE_PREREQUISITES[module].filter((needed) => !on.has(needed)).map((needed) => `${module} requires ${needed}`),
  );
}

/**
 * The profile for a deployment's settings. Throws on an unknown industry or
 * module, a module both enabled and disabled, a malformed slug, or a module
 * whose prerequisite is off, so a misconfigured deployment fails at start
 * instead of quietly serving another configuration.
 */
export function resolveBusinessProfile(settings: BusinessSettings = {}): BusinessProfile {
  const slug = blank(settings.slug) ?? DEFAULT_BUSINESS_SLUG;
  if (!SLUG.test(slug) || slug.length > 63) throw new Error('BUSINESS_SLUG must be a lowercase slug of at most 63 characters.');
  const industry = blank(settings.industry) ?? DEFAULT_INDUSTRY;
  if (!isIndustry(industry)) throw new Error(`BUSINESS_INDUSTRY must be one of ${INDUSTRIES.join(', ')}.`);

  const enable = moduleList(settings.enable, 'BUSINESS_ENABLE');
  const disable = moduleList(settings.disable, 'BUSINESS_DISABLE');
  const both = enable.filter((module) => disable.includes(module));
  if (both.length > 0) throw new Error(`BUSINESS_ENABLE and BUSINESS_DISABLE both list ${both.join(', ')}.`);

  const on = new Set<BusinessModule>([...INDUSTRY_TEMPLATES[industry].modules, ...enable]);
  for (const module of disable) on.delete(module);
  const modules = BUSINESS_MODULES.filter((module) => on.has(module));
  const problems = modulePrerequisiteProblems(modules);
  if (problems.length > 0) throw new Error(`Business modules are inconsistent: ${problems.join('; ')}. Enable the prerequisite or disable the module too.`);
  return { slug, industry, modules };
}

/** Whether a profile, or a list of its modules, has `module` on. */
export function hasModule(profile: Pick<BusinessProfile, 'modules'>, module: BusinessModule): boolean {
  return profile.modules.includes(module);
}
