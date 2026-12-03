// Makes or promotes a staff account (docs/BACKEND.md, "Run it locally"). No
// sign-up ever becomes staff (A5); this is the bootstrap path an operator
// runs against a database they own, through `pnpm --filter @acme/payload
// seed:admin` (src/seed/cli.ts).
//
// An existing account keeps its password, passkeys and sessions and only
// has its role changed. A new account is made through Better Auth's own
// sign-up, so the password is hashed exactly as a sign-in will check it.
import type { Payload } from 'payload';
import { STAFF_ROLES, type StaffRole } from '../access/roles.ts';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../auth/options.ts';

export interface SeedStaffInput {
  email: string;
  role: StaffRole;
  /** Needed only when the account does not exist yet. Never logged. */
  password?: string | undefined;
  name?: string | undefined;
  /**
   * Promote an existing account whose email is not verified. Off by default:
   * anyone can sign up with an address they do not own, and promoting that
   * account would hand staff access to whoever chose the password.
   */
  allowUnverified?: boolean | undefined;
}

export interface SeedStaffResult {
  id: number | string;
  email: string;
  role: StaffRole;
  created: boolean;
}

interface SignUpApi {
  api: { signUpEmail: (args: { body: { email: string; password: string; name: string } }) => Promise<unknown> };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validates the input before anything touches the database. */
export function checkSeedInput(input: { email?: string | undefined; role?: string | undefined; password?: string | undefined }): SeedStaffInput {
  const email = input.email?.trim().toLowerCase();
  if (email === undefined || !EMAIL.test(email)) throw new Error('Give the account email with --email.');
  const role = (input.role ?? 'admin') as StaffRole;
  if (!(STAFF_ROLES as readonly string[]).includes(role)) {
    throw new Error(`--role must be one of ${STAFF_ROLES.join(', ')}. Customers are made by signing up.`);
  }
  const password = input.password === '' ? undefined : input.password;
  if (password !== undefined && (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH)) {
    throw new Error(`The password must be ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`);
  }
  return { email, role, password };
}

export async function seedStaff(payload: Payload, raw: SeedStaffInput): Promise<SeedStaffResult> {
  const input = checkSeedInput(raw);
  const find = () => payload.find({ collection: 'users', where: { email: { equals: input.email } }, limit: 1, overrideAccess: true });
  let existing = (await find()).docs[0];
  let created = false;
  if (existing === undefined) {
    if (input.password === undefined) {
      throw new Error(`No account for ${input.email}. Set ADMIN_SEED_PASSWORD to create one, or sign up first and run this again.`);
    }
    const auth = (payload as unknown as { betterAuth?: SignUpApi }).betterAuth;
    if (auth === undefined) throw new Error('Better Auth is not initialised on this Payload instance.');
    await auth.api.signUpEmail({ body: { email: input.email, password: input.password, name: raw.name?.trim() || input.email.split('@')[0]! } });
    existing = (await find()).docs[0];
    if (existing === undefined) throw new Error(`Sign-up for ${input.email} did not create a user row.`);
    created = true;
  }
  if (!created && existing.emailVerified !== true && raw.allowUnverified !== true) {
    throw new Error(
      `${input.email} has not verified its email, so whoever signed it up may not own the address. ` +
        'Have the owner verify it first, or pass --allow-unverified once you have confirmed who holds the account.',
    );
  }
  // An account this command created has a password the operator chose, so
  // the operator vouches for it and it can sign in where verification is
  // required. A promoted account keeps whatever verification it had.
  const updated = await payload.update({
    collection: 'users',
    id: existing.id,
    data: created ? { role: input.role, emailVerified: true } : { role: input.role },
    overrideAccess: true,
  });
  return { id: updated.id, email: updated.email, role: input.role, created };
}
