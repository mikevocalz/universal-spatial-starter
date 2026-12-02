import type { Env } from '../env.ts';

const industries = {
  furniture: true,
  restaurant: false,
  apparel: false,
  grocery: false,
  education: true,
  services: true,
  wholesale: false,
  digital: false,
} as const;

type Industry = keyof typeof industries;

export interface DeploymentBusiness {
  readonly slug: string;
  readonly industry: Industry;
  readonly consultations: boolean;
}

/** The deployment owns this configuration. Request headers, params and user fields never select it. */
export function readDeploymentBusiness(env: Env): DeploymentBusiness {
  const slug = env.BUSINESS_SLUG ?? 'atelier';
  const industry = env.BUSINESS_INDUSTRY ?? 'furniture';
  const consultations = env.BUSINESS_CONSULTATIONS;

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 63) {
    throw new Error('BUSINESS_SLUG must be a lowercase slug of at most 63 characters.');
  }
  if (!Object.hasOwn(industries, industry)) {
    throw new Error('BUSINESS_INDUSTRY must name a supported industry.');
  }
  if (consultations !== undefined && consultations !== 'true' && consultations !== 'false') {
    throw new Error('BUSINESS_CONSULTATIONS must be true or false.');
  }

  const preset = industry as Industry;
  return { slug, industry: preset, consultations: consultations === undefined ? industries[preset] : consultations === 'true' };
}
