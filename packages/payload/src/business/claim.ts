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

export interface MarkerStore {
  get(): Promise<unknown>;
  compareAndSet(expected: DeploymentMarker | null, next: DeploymentMarker): Promise<boolean>;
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
  if (typeof value !== 'object' || value === null) return false;
  const marker = value as Partial<DeploymentMarker>;
  return typeof marker.slug === 'string' && typeof marker.industry === 'string' &&
    typeof marker.claimedAt === 'string' && Number.isFinite(Date.parse(marker.claimedAt));
}

export async function readDeploymentMarker(store: MarkerStore): Promise<DeploymentMarker | null> {
  const current = await store.get();
  if (current === null || isMarker(current)) return current;
  throw new Error(`The ${DEPLOYMENT_MARKER_KEY} marker is malformed; see docs/BUSINESS-PROFILES.md, "Recovery".`);
}

/** Claim only an unowned database, or refresh metadata for its current owner. */
export async function claimDeployment(store: MarkerStore, business: Pick<BusinessProfile, 'slug' | 'industry'>, now = new Date()): Promise<'claimed' | 'confirmed'> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const current = await readDeploymentMarker(store);
    if (current !== null && current.slug !== business.slug) throw new DeploymentMismatchError(current.slug, business.slug);
    if (current !== null && current.industry === business.industry) return 'confirmed';
    const next = { slug: business.slug, industry: business.industry, claimedAt: current?.claimedAt ?? now.toISOString() };
    if (await store.compareAndSet(current, next)) return current === null ? 'claimed' : 'confirmed';
  }
  throw new Error('The business ownership marker is changing; retry after configuration is stable.');
}

/** A deliberate rename must not overwrite an intervening ownership change. */
export async function reassignDeployment(store: MarkerStore, from: string | undefined, business: Pick<BusinessProfile, 'slug' | 'industry'>): Promise<DeploymentMarker> {
  const previous = await readDeploymentMarker(store);
  if (!previous) throw new Error('This database has no owner yet. Run business:provision instead.');
  if (from !== previous.slug) throw new Error(`--from must name the current owner, "${previous.slug}".`);
  if (!await store.compareAndSet(previous, { ...previous, slug: business.slug, industry: business.industry })) {
    throw new Error('Business ownership changed during the rename; rerun business:status before retrying.');
  }
  return previous;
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
