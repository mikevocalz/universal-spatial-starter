import { CAMPAIGN_PARAMS, isSensitiveText, TEXT_MAX } from './sanitize.ts';

export type CampaignProperties = Partial<Record<(typeof CAMPAIGN_PARAMS)[number], string>>;

/**
 * Campaign tags and ad click ids from a landing URL's query string, for the
 * first page view and as session super-properties (conversion attribution).
 */
export function campaignFromSearch(search: string | URLSearchParams): CampaignProperties {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const out: CampaignProperties = {};
  for (const name of CAMPAIGN_PARAMS) {
    const value = params.get(name)?.trim();
    if (value && !isSensitiveText(value)) out[name] = value.slice(0, TEXT_MAX);
  }
  return out;
}
