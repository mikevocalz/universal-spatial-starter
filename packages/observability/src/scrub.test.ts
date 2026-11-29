import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beforeBreadcrumb, beforeSend, beforeSendSpan } from './sentry/hooks.ts';
import {
  FILTERED,
  FILTERED_EMAIL,
  FILTERED_IP,
  FILTERED_PAYMENT,
  FILTERED_PHONE,
  isMediaAttachment,
  isSensitiveKey,
  scrubEvent,
  scrubFragment,
  scrubParamPairs,
  scrubQuery,
  scrubSpanAttributes,
  scrubStreamedSpan,
  scrubUrl,
  scrubValue,
} from './scrub.ts';

test('credential headers are filtered, harmless ones kept', () => {
  const event = scrubEvent({
    request: {
      url: 'https://shop.example/api/cart',
      headers: {
        Authorization: 'Bearer abc.def.ghi',
        Cookie: 'session=abc',
        'Set-Cookie': 'session=abc; HttpOnly',
        'X-Api-Key': 'k_123',
        'Stripe-Signature': 't=1,v1=abc',
        'X-RevenueCat-Signature': 'abc',
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0',
      },
    },
  });
  const headers: Record<string, string> = event.request!.headers!;
  for (const name of ['Authorization', 'Cookie', 'Set-Cookie', 'X-Api-Key', 'Stripe-Signature', 'X-RevenueCat-Signature']) {
    assert.equal(headers[name], FILTERED, name);
  }
  assert.equal(headers['Content-Type'], 'application/json');
  assert.equal(headers['User-Agent'], 'Mozilla/5.0');
});

test('request bodies, cookies and env never leave', () => {
  const event = scrubEvent({
    request: { url: '/checkout', data: { card: '4242424242424242' }, cookies: { session: 'x' }, env: { SECRET: 'y' } },
  });
  assert.equal('data' in event.request!, false);
  assert.equal('cookies' in event.request!, false);
  assert.equal('env' in event.request!, false);
});

test('sensitive keys are filtered at any depth', () => {
  const value = scrubValue({
    password: 'hunter2',
    nested: { accessToken: 't', refresh_token: 'r', clientSecret: 's', apiKey: 'k' },
    payment: { cardNumber: '4242', cvc: '123', CVV: '123', iban: 'DE89', account_number: '1', routing_number: '2', exp: '12/30' },
    ok: { stage: 'device', count: 3, backend: 'webgpu' },
  }) as Record<string, Record<string, unknown>>;
  assert.equal(value.password, FILTERED);
  for (const key of ['accessToken', 'refresh_token', 'clientSecret', 'apiKey']) assert.equal(value.nested![key], FILTERED, key);
  for (const key of ['cardNumber', 'cvc', 'CVV', 'iban', 'account_number', 'routing_number', 'exp']) assert.equal(value.payment![key], FILTERED, key);
  assert.deepEqual(value.ok, { stage: 'device', count: 3, backend: 'webgpu' });
});

test('ordinary keys that only contain a sensitive word stay', () => {
  for (const key of ['publicPath', 'expected', 'keyboard', 'cardinality', 'domain', 'backend', 'stage']) {
    assert.equal(isSensitiveKey(key), false, key);
  }
});

test('Stripe objects are replaced whole', () => {
  const value = scrubValue({
    intent: { id: 'pi_3Abc', object: 'payment_intent', amount: 1000, client_secret: 'pi_3Abc' + '_secret_' + 'x' },
    event: { id: 'evt_1Abc', object: 'event', data: { object: { id: 'ch_1', object: 'charge' } } },
    session: { id: 'cs_test_a1', object: 'checkout.session' },
    setup: { client_secret: 'seti_1' + '_secret_' + 'x' },
  }) as Record<string, unknown>;
  assert.equal(value.intent, FILTERED_PAYMENT);
  assert.equal(value.event, FILTERED_PAYMENT);
  // `session` is a sensitive key name, so it is filtered before the payload check.
  assert.equal(value.session, FILTERED);
  assert.equal(value.setup, FILTERED_PAYMENT);
});

test('RevenueCat webhook and CustomerInfo payloads are replaced whole', () => {
  const value = scrubValue({
    webhook: { api_version: '1.0', event: { type: 'INITIAL_PURCHASE', app_user_id: 'user_1', price: 9.99 } },
    customer: { originalAppUserId: 'user_1', entitlements: { all: {} } },
    subscriber: { subscriber: { entitlements: {}, original_app_user_id: 'user_1' } },
  }) as Record<string, unknown>;
  assert.equal(value.webhook, FILTERED_PAYMENT);
  assert.equal(value.customer, FILTERED_PAYMENT);
  assert.equal(value.subscriber, FILTERED_PAYMENT);
});

test('emails, phone numbers and IPv4 addresses are masked in text', () => {
  const out = scrubValue('Order for jane.doe+test@example.com, call +1 (415) 555-0134 or 020 7946 0958 from 192.168.1.20') as string;
  assert.equal(out.includes('example.com'), false);
  assert.equal(out.includes('555-0134'), false);
  assert.equal(out.includes('7946'), false);
  assert.equal(out.includes('192.168'), false);
  assert.ok(out.includes(FILTERED_EMAIL));
  assert.ok(out.includes(FILTERED_PHONE));
  assert.ok(out.includes(FILTERED_IP));
});

test('versions, dates and sizes are not mistaken for phone numbers', () => {
  const text = 'v0.1.0 build 42 on 2026-11-29, 1280x800, 5100964 bytes';
  assert.equal(scrubValue(text), text);
});

test('token query and fragment parameters are filtered, others kept', () => {
  assert.equal(
    scrubUrl('https://app.example/cb?code=abc&state=xyz&page=2#access_token=t&token_type=bearer'),
    `https://app.example/cb?code=${FILTERED}&state=${FILTERED}&page=2#access_token=${FILTERED}&token_type=${FILTERED}`,
  );
  assert.equal(scrubUrl('/reset?email=a%40b.c&ref=mail'), `/reset?email=${FILTERED}&ref=mail`);
  assert.equal(scrubUrl('/products/chair#reviews'), '/products/chair#reviews');
  const event = scrubEvent({ request: { url: '/x', query_string: 'token=abc&q=lamp' } });
  assert.equal(event.request!.query_string, `token=${FILTERED}&q=lamp`);
});

test('the user keeps only its opaque id', () => {
  const event = scrubEvent({ user: { id: 'usr_1', email: 'a@b.co', username: 'jane', ip_address: '10.0.0.1' } });
  assert.deepEqual(event.user, { id: 'usr_1' });
  assert.equal(scrubEvent({ user: { email: 'a@b.co' } }).user, undefined);
});

test('exception messages are scrubbed and frame variables dropped', () => {
  const event = scrubEvent({
    exception: { values: [{ value: 'No account for a@b.co', stacktrace: { frames: [{ vars: { password: 'x' } }] } }] },
  });
  const value = event.exception!.values![0]!;
  assert.equal(value.value, `No account for ${FILTERED_EMAIL}`);
  assert.equal('vars' in value.stacktrace!.frames![0]!, false);
});

test('image and camera attachments are removed from the hint', () => {
  const hint = {
    attachments: [
      { filename: 'screenshot.png', contentType: 'image/png' },
      { filename: 'room-scan.heic' },
      { filename: 'camera-frame.bin', contentType: 'application/octet-stream' },
      { filename: 'view-hierarchy.json', contentType: 'application/json' },
      { filename: 'logs.txt', contentType: 'text/plain' },
    ],
  };
  scrubEvent({}, hint);
  assert.deepEqual(
    hint.attachments.map((a) => a.filename),
    ['view-hierarchy.json', 'logs.txt'],
  );
  assert.equal(isMediaAttachment({ contentType: 'video/mp4' }), true);
});

test('fetch breadcrumbs lose bodies and token query strings', () => {
  const crumb = beforeBreadcrumb({
    category: 'fetch',
    data: { url: 'https://api.example/v1?api_key=k&page=1', method: 'POST', body: '{"password":"x"}', response: '{}', headers: { authorization: 'Bearer x' } },
  })!;
  assert.equal(crumb.data!.url, `https://api.example/v1?api_key=${FILTERED}&page=1`);
  assert.equal('body' in crumb.data!, false);
  assert.equal('response' in crumb.data!, false);
  assert.deepEqual(crumb.data!.headers, { authorization: FILTERED });
  assert.equal(crumb.data!.method, 'POST');
});

test('fetch and http breadcrumbs: http.query and http.fragment are scrubbed (Sentry core 10 shape)', () => {
  // core/integrations/http/add-outgoing-request-breadcrumb.js and the browser
  // fetch/xhr breadcrumbs split the query and hash off `url`.
  const crumb = beforeBreadcrumb<{ category: string; type: string; data: Record<string, unknown> }>({
    category: 'fetch',
    type: 'http',
    data: {
      method: 'GET',
      url: 'https://auth.example/callback',
      status_code: 302,
      'http.query': '?code=abc123&state=s1&page=2',
      'http.fragment': '#access_token=eyJh&token_type=bearer&id_token=x',
    },
  })!;
  assert.equal(crumb.data!['http.query'], `?code=${FILTERED}&state=${FILTERED}&page=2`);
  assert.equal(crumb.data!['http.fragment'], `#access_token=${FILTERED}&token_type=${FILTERED}&id_token=${FILTERED}`);
  assert.equal(crumb.data!.status_code, 302);
});

test('bare token=, code= and key= query strings in breadcrumb data and messages are masked', () => {
  const crumb = beforeBreadcrumb({
    category: 'navigation',
    message: 'redirect with code=998877 then page=3',
    data: { search: 'token=abc&page=2', note: 'key=k1;view=grid', nested: { raw: 'otp=4321' }, fine: 'size=3&color=oak' },
  })!;
  assert.equal(crumb.message, `redirect with code=${FILTERED} then page=3`);
  assert.equal(crumb.data!.search, `token=${FILTERED}&page=2`);
  assert.equal(crumb.data!.note, `key=${FILTERED};view=grid`);
  assert.deepEqual(crumb.data!.nested, { raw: `otp=${FILTERED}` });
  assert.equal(crumb.data!.fine, 'size=3&color=oak');
  assert.equal(scrubParamPairs('no pairs here'), 'no pairs here');
  assert.equal(scrubParamPairs('user%5Femail=a&x=1'), `user%5Femail=${FILTERED}&x=1`);
});

test('query and fragment helpers keep or omit their prefix as given', () => {
  assert.equal(scrubQuery('code=1&a=2'), `code=${FILTERED}&a=2`);
  assert.equal(scrubQuery('?code=1'), `?code=${FILTERED}`);
  assert.equal(scrubFragment('#id_token=t'), `#id_token=${FILTERED}`);
  assert.equal(scrubFragment('section-2'), 'section-2');
});

test('span http.fragment and http.query go through the URL scrubber', () => {
  const attributes = scrubSpanAttributes({
    'http.query': '?token=t&page=1',
    'http.fragment': '#access_token=t',
    'url.fragment': 'code=1',
    url: 'https://api.example/x?key=k#refresh_token=r',
  });
  assert.equal(attributes['http.query'], `?token=${FILTERED}&page=1`);
  assert.equal(attributes['http.fragment'], `#access_token=${FILTERED}`);
  assert.equal(attributes['url.fragment'], `code=${FILTERED}`);
  assert.equal(attributes.url, `https://api.example/x?key=${FILTERED}#refresh_token=${FILTERED}`);
  const viaHook = beforeSendSpan({ name: 'GET /x', attributes: { 'http.fragment': '#code=1' } });
  assert.equal(viaHook.attributes?.['http.fragment'], `#code=${FILTERED}`);
});

test('transaction spans and streamed spans are scrubbed', () => {
  const event = scrubEvent({
    spans: [{ description: 'GET https://api.example/me?token=t', data: { 'http.request.header.authorization': 'Bearer x', 'db.query.parameter.0': 'a@b.co', 'url.full': 'https://x.example/?code=1' } }],
  });
  const span = event.spans![0]!;
  assert.equal(span.description, `GET https://api.example/me?token=${FILTERED}`);
  assert.equal(span.data!['http.request.header.authorization'], FILTERED);
  assert.equal(span.data!['db.query.parameter.0'], FILTERED);
  assert.equal(span.data!['url.full'], `https://x.example/?code=${FILTERED}`);

  const streamed = scrubStreamedSpan({
    name: 'POST /api/checkout',
    attributes: { 'http.response.header.set-cookie': 's=1', 'http.request.body': '{}', 'url.query': 'session_id=cs_1&step=2', 'app.domain': 'checkout.stripe' },
  });
  assert.equal(streamed.attributes['http.response.header.set-cookie'], FILTERED);
  assert.equal(streamed.attributes['http.request.body'], FILTERED);
  assert.equal(streamed.attributes['url.query'], `session_id=${FILTERED}&step=2`);
  assert.equal(streamed.attributes['app.domain'], 'checkout.stripe');
});

test('extra and contexts are scrubbed', () => {
  const event = scrubEvent({
    extra: { body: { object: 'payment_intent' }, note: 'mail me at x@y.io' },
    contexts: { domain: { name: 'auth', token: 't', stage: 'sign-in' } },
  });
  assert.equal(event.extra!.body, FILTERED_PAYMENT);
  assert.equal(event.extra!.note, `mail me at ${FILTERED_EMAIL}`);
  assert.deepEqual(event.contexts!.domain, { name: 'auth', token: FILTERED, stage: 'sign-in' });
});

test('cycles and deep values do not throw', () => {
  const a: Record<string, unknown> = { stage: 'x' };
  a.self = a;
  const out = scrubValue(a) as Record<string, unknown>;
  assert.equal(out.self, '[Circular]');
  let deep: Record<string, unknown> = {};
  const root = deep;
  for (let i = 0; i < 20; i += 1) deep = (deep.next = {}) as Record<string, unknown>;
  assert.doesNotThrow(() => scrubValue(root));
});

test('hooks fail closed', () => {
  const hostile = {
    get request(): never {
      throw new Error('boom');
    },
  };
  assert.equal(beforeSend(hostile as never), null);
  const span = beforeSendSpan({
    name: 'x',
    get attributes(): never {
      throw new Error('boom');
    },
  } as never) as { attributes: object };
  assert.deepEqual(span.attributes, {});
});
