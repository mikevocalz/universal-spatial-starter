// Regression tests for patches/ (docs/evidence/W4/PATCHES.md). Each test is
// the bug's case run against the installed, patched package; with the patch
// removed it fails. The end-to-end case, a Payload APIError thrown while
// Better Auth writes a user, is in integration.test.ts.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isAPIError as coreIsAPIError } from '@better-auth/core/utils/is-api-error';
import { APIError as BetterCallAPIError, createEndpoint, createRouter } from 'better-call';
import { APIError as PayloadAPIError } from 'payload';

describe('patches/better-call@1.4.6.patch', () => {
  it('renders a Payload APIError thrown by an endpoint as a real 500, not "200 <status>" with no body', async () => {
    const boom = createEndpoint('/boom', { method: 'GET' }, async () => {
      throw new PayloadAPIError('Payload refused the write', 500);
    });
    const router = createRouter({ boom }, { onError: () => undefined });
    const response = await router.handler(new Request('http://localhost/boom'));
    assert.equal(response.status, 500);
  });

  it('still renders its own APIError with its status and body', async () => {
    const nope = createEndpoint('/nope', { method: 'GET' }, async () => {
      throw new BetterCallAPIError('FORBIDDEN', { message: 'no' });
    });
    const router = createRouter({ nope });
    const response = await router.handler(new Request('http://localhost/nope'));
    assert.equal(response.status, 403);
    assert.equal(((await response.json()) as { message: string }).message, 'no');
  });
});

describe('patches/@better-auth__core@1.7.29.patch', () => {
  it('does not take a Payload APIError for its own', () => {
    const error = new PayloadAPIError('Payload refused the write', 400);
    assert.equal(error.name, 'APIError');
    assert.equal(coreIsAPIError(error), false);
  });

  it('still recognises better-call APIErrors and name-matched ones with a numeric statusCode', () => {
    assert.equal(coreIsAPIError(new BetterCallAPIError('BAD_REQUEST')), true);
    assert.equal(coreIsAPIError(Object.assign(new Error('x'), { name: 'APIError', statusCode: 400 })), true);
  });
});
