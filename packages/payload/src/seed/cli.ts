// `pnpm --filter @acme/payload seed:admin --email <address> [--role ops] [--name "Ada"] [--allow-unverified]`
//
// Promotes an existing account to a staff role, or creates it when
// ADMIN_SEED_PASSWORD is set in the environment (never as an argument, so
// it stays out of shell history and process lists). Runs against
// DATABASE_URL with the migrations already applied (`pnpm migrate`).
import { parseArgs } from 'node:util';
import { getPayload } from 'payload';
import { checkSeedInput, seedStaff, type SeedStaffInput } from './staff.ts';

let input: SeedStaffInput;
try {
  const { values } = parseArgs({
    options: { email: { type: 'string' }, role: { type: 'string' }, name: { type: 'string' }, 'allow-unverified': { type: 'boolean' } },
    allowPositionals: false,
  });
  input = { ...checkSeedInput({ email: values.email, role: values.role, password: process.env.ADMIN_SEED_PASSWORD }), name: values.name, allowUnverified: values['allow-unverified'] === true };
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(2);
}

const { default: config } = await import('../payload.config.ts');
const payload = await getPayload({ config });
try {
  const result = await seedStaff(payload, input);
  console.log(`${result.created ? 'Created' : 'Updated'} ${result.email} as ${result.role} (user ${result.id}).`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await payload.destroy();
}
