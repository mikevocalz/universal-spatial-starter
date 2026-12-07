import { getPayload } from 'payload';
import config from '../payload.config.ts';
import { readUserId } from '../access/roles.ts';

export async function demoCustomer(req: Request): Promise<string | null> {
  if (!req.headers.has('cookie') && !req.headers.has('authorization')) return null;
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: req.headers });
  const id = readUserId(user);
  return id === undefined ? null : String(id);
}
