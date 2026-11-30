import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cleanSummary } from '../audit/log.ts';
import { MAX_SCRUBBED_LENGTH, scrubError, scrubText } from '../webhooks/scrub.ts';

// Values are made up and only shaped like the real thing.
describe('scrubber', () => {
  const cases: [string, string][] = [
    ['key sk_' + 'test_51FakeFakeFake0123456789 leaked', '[stripe-key]'],
    ['rk_' + 'live_FakeRestricted01 here', '[stripe-key]'],
    ['secret whsec' + '_FakeSigningSecret0123', '[webhook-secret]'],
    ['pi_3Fake0123' + '_secret_Fake4567', '[client-secret]'],
    ['Authorization: Bearer ' + 'abc.def-ghi_jkl', '[credential]'],
    ['token ' + 'eyJhbGciOiJFZERTQSJ9' + '.eyJzdWIiOiIxIn0.c2lnbmF0dXJl', '[jwt]'],
    ['sig t=1700000000,v1=0123456789abcdef', '[signature]'],
    ['card 4242 4242 4242 4242 declined', '[number]'],
    ['card 4000000000000002', '[number]'],
    ['user buyer@example.com failed', '[email]'],
    ['db postgresql://u:p@localhost:5432/x down', '[connection-string]'],
    ['rc key appl' + '_FakeFakeFake0123 public', '[api-key]'],
  ];
  for (const [input, marker] of cases) {
    it(`removes ${marker} from "${input.slice(0, 24)}…"`, () => {
      const out = scrubText(input);
      assert.ok(out.includes(marker), out);
      assert.doesNotMatch(out, /4242 4242|whsec_F|sk_test_5|buyer@|Bearer abc|u:p@/);
    });
  }

  it('keeps ordinary text', () => {
    assert.equal(scrubText('No such customer: cus_Fake01'), 'No such customer: cus_Fake01');
  });

  it('cuts long text', () => {
    assert.equal(scrubText('x'.repeat(2000)).length, MAX_SCRUBBED_LENGTH);
  });

  it('keeps an error to its name and message, never its stack or cause', () => {
    const error = new Error('Stripe said no for sk_' + 'test_FakeFake0123', { cause: new Error('cause with whsec' + '_Fake0123') });
    const out = scrubError(error);
    assert.equal(out, 'Error: Stripe said no for [stripe-key]');
    assert.equal(scrubError({ weird: true }), 'Unknown error');
  });

  it('flattens and scrubs audit summaries', () => {
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, i]));
    assert.equal(Object.keys(cleanSummary(many)!).length, 20);
    assert.deepEqual(cleanSummary({ email: 'a@example.com', n: Number.NaN, ok: true }), { email: '[email]', n: null, ok: true });
    assert.equal(cleanSummary(undefined), null);
  });
});
