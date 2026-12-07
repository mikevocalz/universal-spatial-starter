import type { Endpoint } from 'payload';
import { readUserId, userHasRole } from '../access/roles.ts';
import { CRM_MANAGER_ROLES } from '../crm/policy.ts';
import { medusaAdminCall, readMedusaAdminEnv } from '../inbox/medusa-admin.ts';

const kinds = ['promotions', 'campaigns'] as const;
export type PromotionKind = (typeof kinds)[number];
export type PromotionPage = {
  state: 'ready' | 'not-configured' | 'unavailable';
  rows: { id: string; title: string; detail: string; status: string }[];
  hasNext: boolean;
  manageUrl?: string;
};
const pageSize = 20;
const fields = {
  promotions: 'id,code,status,type,is_automatic,campaign.name',
  campaigns: 'id,name,campaign_identifier,starts_at,ends_at',
} satisfies Record<PromotionKind, string>;
const value = (v: unknown) => typeof v === 'string' ? v.trim().slice(0, 160) : '';
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'private, no-store', vary: 'Cookie, Authorization' } });

function campaignSchedule(start: unknown, end: unknown, now: number) {
  const starts = Date.parse(value(start)), ends = Date.parse(value(end));
  if (Number.isFinite(ends) && ends <= now) return 'Ended';
  if (Number.isFinite(starts) && starts > now) return 'Scheduled';
  if (Number.isFinite(starts) || Number.isFinite(ends)) return 'Current window';
  return 'No schedule set';
}

export async function readStaffPromotions(kind: PromotionKind, page: number): Promise<PromotionPage> {
  const empty = { rows: [], hasNext: false };
  let manageUrl: string | undefined;
  try {
    const env = readMedusaAdminEnv(process.env);
    if (!env) return { state: 'not-configured', ...empty };
    const host = new URL(env.backendUrl);
    if (host.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(host.hostname)) {
      manageUrl = new URL('/app/' + kind, host.origin).href;
    }
    const params = new URLSearchParams({ limit: String(pageSize), offset: String((page - 1) * pageSize), fields: fields[kind], order: '-created_at' });
    const response = await medusaAdminCall<Record<string, unknown>>(env, 'GET', '/admin/' + kind + '?' + params);
    const records = response[kind];
    if (!Array.isArray(records) || records.length > pageSize || typeof response.count !== 'number' || !Number.isSafeInteger(response.count) || response.count < 0) {
      return { state: 'unavailable', ...empty, manageUrl };
    }
    const rows = records.map((row: Record<string, unknown> | null) => {
      const id = value(row?.id);
      const title = value(kind === 'promotions' ? row?.code : row?.name);
      if (!id || !title) return null;
      if (kind === 'campaigns') return { id, title, detail: value(row?.campaign_identifier) || '—', status: campaignSchedule(row?.starts_at, row?.ends_at, Date.now()) };
      const campaign = row?.campaign as { name?: unknown } | null | undefined;
      const method = row?.is_automatic === true ? 'Automatic' : 'Code';
      return { id, title, detail: [method, value(campaign?.name)].filter(Boolean).join(' · '), status: value(row?.status) || 'Not available' };
    });
    if (rows.some(row => row === null)) return { state: 'unavailable', ...empty, manageUrl };
    return { state: 'ready', rows: rows.filter(row => row !== null), hasNext: page * pageSize < response.count, manageUrl };
  } catch {
    return { state: 'unavailable', ...empty, manageUrl };
  }
}

export const staffPromotionsEndpoint: Endpoint = {
  path: '/admin-workspace/promotions', method: 'get',
  handler: async req => {
    const id = readUserId(req.user);
    if (req.user?.collection !== 'users' || id === undefined) return reply({ error: 'Sign in to the staff dashboard.' }, 401);
    if (!userHasRole(req.user, CRM_MANAGER_ROLES)) return reply({ error: 'Promotion access is required.' }, 403);
    const query = new URL(req.url ?? '/', 'http://localhost').searchParams;
    const kind = query.get('kind') ?? 'promotions';
    const page = query.get('page') ?? '1';
    if ((kind !== 'promotions' && kind !== 'campaigns') || !/^[1-9]\d{0,2}$/.test(page) ||
        [...query.keys()].some(key => key !== 'kind' && key !== 'page') || query.getAll('kind').length > 1 || query.getAll('page').length > 1) {
      return reply({ error: 'Invalid promotions request.' }, 400);
    }
    try {
      const current = await req.payload.findByID({ collection: 'users', id, depth: 0, select: { role: true }, overrideAccess: true, req });
      if (!userHasRole(current, CRM_MANAGER_ROLES)) return reply({ error: 'Promotion access is required.' }, 403);
      return reply(await readStaffPromotions(kind, Number(page)));
    } catch {
      return reply({ error: 'Promotions could not be loaded.' }, 503);
    }
  },
};
