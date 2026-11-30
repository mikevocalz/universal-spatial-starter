// The default onError: webhook and sync failures reach Sentry through
// @acme/observability's hub, scrubbed, and nothing is sent where Sentry has
// not started. A fake sink stands in for the SDK; no Sentry account is used.
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { registerObservabilitySink, resetObservabilityHubForTests } from '@acme/observability/hub';
import { configureServerHooks, DEFAULT_SERVER_HOOKS, reportError } from '../hooks.ts';

type Captured = { domain: string | null; error: Error; context: Record<string, unknown> };

function fakeSink(captured: Captured[]) {
  return {
    capture: (request: Captured) => captured.push(request),
    span: <T>(_domain: string, _name: string, _attributes: Record<string, unknown>, callback: () => T) => callback(),
    setTags: () => {},
    setUser: () => {},
  };
}

// Made-up values, built in parts so no key-shaped literal sits in the source.
const KEY = 'sk_' + 'test_' + 'unitTestOnly0123456789';
const EMAIL = 'shopper' + '@example.com';

describe('server onError', () => {
  afterEach(() => resetObservabilityHubForTests());

  it('is wired to Sentry by default, with a scrubbed message, the stack frames and no cause', () => {
    const captured: Captured[] = [];
    registerObservabilitySink(fakeSink(captured));
    const error = new TypeError(`Stripe refused ${KEY} for ${EMAIL}`, { cause: { body: 'raw request' } });
    reportError('webhooks', error, { provider: 'stripe', type: 'customer.created', eventId: 'evt_unit_0001' });

    assert.equal(captured.length, 1);
    const [first] = captured;
    assert.equal(first!.domain, 'webhooks');
    assert.deepEqual(first!.context, { provider: 'stripe', type: 'customer.created', eventId: 'evt_unit_0001' });
    assert.equal(first!.error.name, 'TypeError');
    assert.equal(first!.error.message, 'Stripe refused [stripe-key] for [email]');
    assert.equal(first!.error.cause, undefined);
    const stack = first!.error.stack ?? '';
    assert.ok(!stack.includes(KEY) && !stack.includes(EMAIL), stack);
    assert.match(stack, /^TypeError: Stripe refused \[stripe-key\]/);
    assert.match(stack, /\n\s+at /, 'keeps the frames');
  });

  it('sends nothing for a domain Sentry does not know, or while Sentry is unconfigured', () => {
    const captured: Captured[] = [];
    reportError('webhooks', new Error('before Sentry'), {});
    registerObservabilitySink(fakeSink(captured));
    reportError('not-a-domain', new Error('unknown domain'), {});
    assert.deepEqual(captured, [], 'the unconfigured hub drops, it does not queue');
  });

  it('can be replaced and restored, and a throwing reporter never reaches the caller', () => {
    const previous = configureServerHooks({
      onError: () => {
        throw new Error('reporter down');
      },
    });
    try {
      assert.doesNotThrow(() => reportError('webhooks', new Error('x'), {}));
    } finally {
      configureServerHooks(previous);
    }
    assert.equal(previous, DEFAULT_SERVER_HOOKS);
  });
});
