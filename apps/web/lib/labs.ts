import { featureFlags } from '@acme/app/navigation/registry';

/**
 * The labs flag on web (decision 2): on in development, off in production
 * builds. `ATELIER_LABS=1` turns it on for one production build, which is how
 * the W1 direction routes get a Lighthouse run on optimised output.
 */
export const labsEnabled = featureFlags({ production: process.env.NODE_ENV === 'production' }).labs || process.env.ATELIER_LABS === '1';
