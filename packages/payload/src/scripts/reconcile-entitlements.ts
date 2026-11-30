// `pnpm --filter @acme/payload reconcile:entitlements`
//
// One reconcile run against the database in DATABASE_URL (docs/billing/webhooks.md).
// Schedule it yourself, for example every 15 minutes; nothing in this repo
// does. Reads from RevenueCat with REVENUECAT_SECRET_API_KEY and writes only
// to this database. Prints counts, never ids or emails.
import { getPayload } from 'payload';
import { readRevenueCatEnv } from '../revenuecat/env.ts';
import { reconcileRevenueCat } from '../revenuecat/reconcile.ts';

const env = readRevenueCatEnv(process.env);
if (env.status !== 'configured') {
  console.error(`RevenueCat is ${env.status}: ${env.reason}`);
  process.exit(env.status === 'unconfigured' ? 0 : 1);
}
const { default: config } = await import('../payload.config.ts');
const payload = await getPayload({ config: await config });
try {
  const report = await reconcileRevenueCat(payload, { secretApiKey: env.secretApiKey, allowSandbox: env.allowSandbox });
  console.log(JSON.stringify(report));
  process.exitCode = report.events.failed > 0 || report.usersFailed > 0 ? 1 : 0;
} finally {
  await payload.destroy();
}
