// The deployment ownership marker. One business per database
// (docs/BUSINESS-PROFILES.md): the first start against a database records the
// business slug in Payload's key-value table, and every later start compares.
// A deployment pointed at another business's database refuses to start, so a
// copied DATABASE_URL cannot serve one business's customers, orders, inbox or
// wishlists to another.
import type { BusinessProfile } from '@acme/app/business/capabilities';

export const DEPLOYMENT_MARKER_KEY = 'business:deployment';

export interface DeploymentMarker {
  readonly slug: string;
  readonly industry: string;
  readonly claimedAt: string;
}

/** The two calls of Payload's KV adapter (`payload.kv`) the marker needs. */
export interface MarkerStore {
  get<T extends NonNullable<unknown>>(key: string): Promise<T | null>;
  set(key: string, value: NonNullable<unknown>): Promise<void>;
}

export class DeploymentMismatchError extends Error {
  constructor(owner: string, slug: string) {
    super(
      `This database belongs to business "${owner}", but BUSINESS_SLUG is "${slug}". Point DATABASE_URL at ${slug}'s own database, or set BUSINESS_SLUG=${owner}. See docs/BUSINESS-PROFILES.md, "Recovery".`,
    );
    this.name = 'DeploymentMismatchError';
  }
}

function isMarker(value: unknown): value is DeploymentMarker {
  return typeof value === 'object' && value !== null && typeof (value as { slug?: unknown }).slug === 'string';
}

/**
 * Records `business` as the database's owner, or confirms it already is.
 * Throws {@link DeploymentMismatchError} when another business owns it. An
 * industry change for the same business only updates the marker.
 */
export async function claimDeployment(store: MarkerStore, business: Pick<BusinessProfile, 'slug' | 'industry'>, now = new Date()): Promise<'claimed' | 'confirmed'> {
  const current = await store.get<NonNullable<unknown>>(DEPLOYMENT_MARKER_KEY);
  if (current !== null && !isMarker(current)) throw new Error(`The ${DEPLOYMENT_MARKER_KEY} marker is malformed; see docs/BUSINESS-PROFILES.md, "Recovery".`);
  if (current !== null && current.slug !== business.slug) throw new DeploymentMismatchError(current.slug, business.slug);
  if (current !== null && current.industry === business.industry) return 'confirmed';

  const marker: DeploymentMarker = { slug: business.slug, industry: business.industry, claimedAt: current?.claimedAt ?? now.toISOString() };
  await store.set(DEPLOYMENT_MARKER_KEY, marker);
  // Two deployments starting against one fresh database: the later write wins
  // and the earlier one sees it here.
  const after = await store.get<NonNullable<unknown>>(DEPLOYMENT_MARKER_KEY);
  if (!isMarker(after) || after.slug !== business.slug) throw new DeploymentMismatchError(isMarker(after) ? after.slug : 'unknown', business.slug);
  return current === null ? 'claimed' : 'confirmed';
}

/** Postgres `undefined_table`, anywhere in the cause chain. */
function isMissingTable(error: unknown): boolean {
  let cause: unknown = error;
  for (let depth = 0; depth < 5 && typeof cause === 'object' && cause !== null; depth += 1) {
    if ((cause as { code?: unknown }).code === '42P01') return true;
    cause = (cause as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * Payload's `onInit`: claims the database, except before its first migration,
 * when the key-value table does not exist yet. That start serves nothing (no
 * table exists), and the first start after `payload migrate` claims it.
 */
export async function claimDeploymentOnInit(
  store: MarkerStore,
  business: Pick<BusinessProfile, 'slug' | 'industry'>,
  logger: { warn(message: string): void },
): Promise<void> {
  try {
    await claimDeployment(store, business);
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    logger.warn(`Business "${business.slug}" has not claimed this database yet: run the migrations, then restart.`);
  }
}
