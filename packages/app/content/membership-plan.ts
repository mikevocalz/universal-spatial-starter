// The Studio+ plan as Payload's `membership-plans` collection holds it: the
// name and the benefits list. Prices are never here; they come from the
// RevenueCat offering (docs/adr/0016). Imports no React.
import type { Load } from './load.ts';

export interface PlanBenefits {
  readonly name: string;
  readonly features: readonly string[];
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export function planBenefits(doc: unknown): PlanBenefits | null {
  if (typeof doc !== 'object' || doc === null) return null;
  const d = doc as Record<string, unknown>;
  if (d.active === false || typeof d.name !== 'string' || !d.name) return null;
  const features = (Array.isArray(d.features) ? d.features : [])
    .map((row) => (typeof row === 'object' && row !== null && typeof (row as { feature?: unknown }).feature === 'string' ? (row as { feature: string }).feature.trim() : ''))
    .filter(Boolean);
  return { name: d.name, features };
}

/** The plan with `slug`. A plan that is missing or switched off reads as missing. */
export async function fetchPlanBenefits(origin: string, slug: string, fetcher: Fetch = fetch): Promise<Load<PlanBenefits>> {
  try {
    const response = await fetcher(`${origin.replace(/\/$/, '')}/payload-api/membership-plans?where[slug][equals]=${encodeURIComponent(slug)}&limit=1&depth=0`, { headers: { accept: 'application/json' } });
    if (!response.ok) return { state: 'error' };
    const body = (await response.json()) as { docs?: unknown };
    const plan = planBenefits(Array.isArray(body.docs) ? body.docs[0] : undefined);
    return plan ? { state: 'ready', value: plan } : { state: 'missing' };
  } catch {
    return { state: 'error' };
  }
}
