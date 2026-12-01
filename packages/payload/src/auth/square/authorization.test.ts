import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSquareOrganizationAuthorizer } from './authorization.ts';

test('only authoritative membership grants merchant access; multiple roles are supported', async () => {
  const actor = { organizationId: 'org-a', userId: 'user-a', sessionId: 'session-a' };
  const authorize = createSquareOrganizationAuthorizer({ lookupMembership: async (org, user) =>
    org === 'org-a' && user === 'user-a' ? { role: 'member, admin' } : null });
  assert.equal(await authorize(actor), true);
  assert.equal(await authorize({ ...actor, organizationId: 'org-b' }), false);
  assert.equal(await authorize({ ...actor, userId: 'user-b' }), false);
  const member = createSquareOrganizationAuthorizer({ lookupMembership: async () => ({ role: 'member' }) });
  assert.equal(await member(actor), false);
});
