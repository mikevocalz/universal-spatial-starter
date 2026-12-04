// `pnpm business:status`, `pnpm business:provision` and
// `pnpm business:reassign --from <slug>` (docs/BUSINESS-PROFILES.md).
//
// status     Prints the profile BUSINESS_* resolves to and the business the
//            database's ownership marker names. Changes nothing.
// provision  Run after `pnpm db:migrate` on a new business's database:
//            records this business as the owner, or confirms it already is.
// reassign   Recovery for a renamed business: moves the marker from the slug
//            given with --from (it must be the current owner) to BUSINESS_SLUG.
//
// Each runs against DATABASE_URL without Payload's own start-up claim, so a
// mismatch is reported instead of stopping the command.
import { parseArgs } from 'node:util';
import { getPayload } from 'payload';
import { claimDeployment, readDeploymentMarker, reassignDeployment } from './claim.ts';
import { postgresMarkerStore } from './marker-postgres.ts';
import { readDeploymentBusiness } from './deployment.ts';

const { positionals, values } = parseArgs({ options: { from: { type: 'string' } }, allowPositionals: true });
const command = positionals[0];
if (command !== 'status' && command !== 'provision' && command !== 'reassign') {
  console.error('Usage: business:status | business:provision | business:reassign --from <current-owner-slug>');
  process.exit(2);
}

const business = readDeploymentBusiness(process.env);
const { default: config } = await import('../payload.config.ts');
const payload = await getPayload({ config, disableOnInit: true });
try {
  const store = postgresMarkerStore(payload.db);
  if (command === 'status') {
    const marker = await readDeploymentMarker(store);
    console.log(JSON.stringify({ configured: business, owner: marker, matches: marker === null ? null : marker.slug === business.slug }, null, 2));
  } else if (command === 'provision') {
    const result = await claimDeployment(store, business);
    console.log(`${result === 'claimed' ? 'Claimed' : 'Confirmed'} this database for "${business.slug}" (${business.industry}): ${business.modules.join(', ') || 'no optional modules'}.`);
  } else {
    const marker = await reassignDeployment(store, values.from, business);
    console.log(`Moved this database from "${marker.slug}" to "${business.slug}".`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await payload.destroy();
}
