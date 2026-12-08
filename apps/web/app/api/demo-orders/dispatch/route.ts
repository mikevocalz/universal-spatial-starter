import { timingSafeEqual } from 'node:crypto';
import { replenishDemoConsultations } from '@acme/payload/demo/consultations';
import { dispatch, enabled, expireDemoPhones } from '@acme/payload/demo/orders';

export async function GET(request: Request) {
  const key = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from('Bearer ' + key);
  if (!enabled() || !key || supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) return new Response(null, { status: 404 });
  const [sent] = await Promise.all([expireDemoPhones().then(() => dispatch()), replenishDemoConsultations()]);
  return Response.json({ sent }, { headers: { 'cache-control': 'no-store' } });
}
