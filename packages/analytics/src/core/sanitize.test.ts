import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SEARCH_QUERY_MAX } from './events.ts';
import { isSensitiveText, sanitizeEvent, sanitizeProperties, sanitizeUrl, TEXT_MAX } from './sanitize.ts';

test('drops keys that name personal or payment data', () => {
  const out = sanitizeProperties({
    email: 'a@b.co',
    user_email: 'x',
    phone: '1',
    phoneNumber: '1',
    password: 'p',
    card_number: '1',
    cvc: '1',
    iban: '1',
    shipping_address: '1',
    street: '1',
    postcode: '1',
    authorization: 'Bearer x',
    access_token: 'x',
    $cookie: 'x',
    first_name: 'Ada',
    latitude: 40.7,
    payment_method: 'visa',
    product_slug: 'oak-bench',
  });
  assert.deepEqual(out, { product_slug: 'oak-bench' });
});

test('drops values that look like contact data, cards or secrets, whatever the key', () => {
  const out = sanitizeProperties({
    note: 'mail me at ada@example.com',
    contact: '+1 (212) 555-0199',
    ref: '4242 4242 4242 4242',
    header: 'Bearer abcdefghijklmnop',
    jwt: 'eyJhbGciOiJIUzI1NiJ9' + '.eyJzdWIiOiIxMjMifQ' + '.c2lnbmF0dXJl',
    // Split so no full key pattern sits in source (push protection scans test files too).
    key: 'sk_' + 'live_1234567890abcdef',
    opaque: 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7',
    project_id: '5f0c1c9a-8a5e-4c2b-9d1e-2f3a4b5c6d7e',
    order_id: '1001',
    collection_slug: 'linen-2026',
  });
  assert.deepEqual(out, { project_id: '5f0c1c9a-8a5e-4c2b-9d1e-2f3a4b5c6d7e', order_id: '1001', collection_slug: 'linen-2026' });
});

test('a card-length number that fails Luhn is kept', () => {
  assert.equal(isSensitiveText('4242 4242 4242 4241'), false);
  assert.equal(isSensitiveText('4242424242424242'), true);
});

test('search queries are dropped past the cap or when they hold contact data', () => {
  const long = 'x'.repeat(SEARCH_QUERY_MAX + 1);
  assert.deepEqual(sanitizeProperties({ query: '  oak   bench ' }), { query: 'oak bench' });
  assert.deepEqual(sanitizeProperties({ query: long }), {});
  assert.deepEqual(sanitizeProperties({ q: 'sofa for ada@example.com' }), {});
});

test('a phone number inside other text is caught', () => {
  assert.deepEqual(sanitizeProperties({ query: 'sofa call +1 (212) 555-0199' }), {});
  assert.deepEqual(sanitizeProperties({ note: 'ring me on 020 7946 0958 after six' }), {});
  assert.equal(isSensitiveText('+44 20 7946 0958'), true);
});

test('dates, times, prices and ids are not read as phone numbers', () => {
  for (const text of ['2026-11-30 00:06:43', '2026-11-30T00:06:43Z', 'order_123456789', 'linen-2026', '1,299.00', 'oak bench 180 x 90']) {
    assert.equal(isSensitiveText(text), false, text);
  }
});

test('other text is capped', () => {
  const out = sanitizeProperties({ placement: 'p'.repeat(TEXT_MAX + 50) });
  assert.equal((out.placement as string).length, TEXT_MAX);
});

test('URLs keep origin, path and campaign parameters only', () => {
  assert.equal(
    sanitizeUrl('https://user:pw@shop.example/products/oak?utm_source=ig&token=abc&email=a%40b.co&gclid=xyz#reset=1'),
    'https://shop.example/products/oak?utm_source=ig&gclid=xyz',
  );
  assert.equal(sanitizeUrl('/account?session=abc'), '/account');
  const out = sanitizeProperties({ $current_url: 'https://shop.example/search?q=my+address', $referrer: 'https://mail.example/?inbox=ada@example.com' });
  assert.deepEqual(out, { $current_url: 'https://shop.example/search', $referrer: 'https://mail.example/' });
});

test('nested objects and arrays are scrubbed too', () => {
  const out = sanitizeProperties({ items: [{ product_slug: 'a', email: 'x@y.z' }, 'ada@example.com', 3], meta: { a: { b: { c: { d: 1 } } } } });
  assert.deepEqual(out, { items: [{ product_slug: 'a' }, 3], meta: { a: { b: {} } } });
});

test('before_send keeps SDK ids and scrubs person properties', () => {
  const event = sanitizeEvent({
    event: '$pageview',
    properties: {
      token: 'phc_project',
      distinct_id: 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7',
      $session_id: '0192b3c4-d5e6-7f80-9123-456789abcdef',
      $current_url: 'https://shop.example/checkout?cart=123&utm_campaign=fall',
      email: 'a@b.co',
    },
    $set: { email: 'a@b.co', plan_period: 'annual' },
  });
  assert.deepEqual(event.properties, {
    $current_url: 'https://shop.example/checkout?utm_campaign=fall',
    token: 'phc_project',
    distinct_id: 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7',
    $session_id: '0192b3c4-d5e6-7f80-9123-456789abcdef',
  });
  assert.deepEqual(event.$set, { plan_period: 'annual' });
});

test('never throws on odd input', () => {
  assert.deepEqual(sanitizeProperties(null), {});
  assert.deepEqual(sanitizeProperties({ f: () => 1, s: Symbol('x'), n: Number.NaN, d: new Date(0) }), { d: '1970-01-01T00:00:00.000Z' });
});
