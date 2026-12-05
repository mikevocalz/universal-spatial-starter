import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Payload } from 'payload';
import { providerHealth } from '../admin/providers.ts';
import { createAuthMailer } from './email.ts';
import { createPayloadEmailAdapter } from './payload-email.ts';

const sender = 'ATELIER <studio@example.com>';
const payload = {} as Payload; // Adapter has no database or request-context dependency.
const recipient = 'customer@example.net';

test('Payload is registered with a fail-closed adapter when Resend is unavailable', async () => {
  assert.equal(createAuthMailer({ resendApiKey: 'fixture-value', emailFrom: 'not a mailbox' }), undefined);
  const options = [
    createPayloadEmailAdapter(undefined, undefined),
    createPayloadEmailAdapter(sender, undefined),
    createPayloadEmailAdapter('ATELIER <wrong>\r\nBcc: leak@example.net', async () => assert.fail('sent')),
  ];
  for (const adapter of options) {
    const email = adapter({ payload });
    assert.equal(email.name, 'atelier-resend');
    await assert.rejects(email.sendEmail({ to: recipient, subject: 'Private link', text: 'private-token' }),
      { message: 'Payload email is off. Configure RESEND_API_KEY and AUTH_EMAIL_FROM.' });
  }
});

test('both Better Auth and Payload send through the same configured Resend SDK', async (t) => {
  const sent: unknown[] = [];
  t.mock.method(globalThis, 'fetch', async (_url: unknown, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ id: 'fixture-id' }), { status: 200 });
  });
  const send = createAuthMailer({ resendApiKey: 're_fixture', emailFrom: sender });
  assert.ok(send);
  const email = createPayloadEmailAdapter(sender, send)({ payload });
  assert.equal(email.defaultFromAddress, 'studio@example.com');
  assert.equal(email.defaultFromName, 'ATELIER');

  await send({ to: recipient, subject: 'Account', text: 'Text', html: '<b>Account</b>' });
  await email.sendEmail({
    from: 'fake@example.org',
    to: recipient,
    subject: 'Payload',
    html: '<b>Payload</b>',
  });
  await email.sendEmail({ to: recipient, subject: 'Plain', text: 'Body' });
  assert.deepEqual(sent, [
    { from: sender, to: recipient, subject: 'Account', text: 'Text', html: '<b>Account</b>' },
    { from: sender, to: recipient, subject: 'Payload', html: '<b>Payload</b>' },
    { from: sender, to: recipient, subject: 'Plain', text: 'Body' },
  ]);
});

test('rejects multi-recipient and unsupported options before calling the sender', async () => {
  const email = createPayloadEmailAdapter(sender, async () => assert.fail('sent'))({ payload });
  const base = { to: recipient, subject: 'Private link', text: 'private-token' };
  for (const input of [
    { ...base, to: [recipient, 'extra@example.net'] },
    { ...base, to: `${recipient},extra@example.net` },
    { ...base, subject: 'Subject\r\nBcc: extra@example.net' },
    { ...base, bcc: 'extra@example.net' },
    { ...base, attachments: [{ path: '/private.txt' }] },
    { ...base, text: undefined, html: '   ' },
  ]) {
    await assert.rejects(email.sendEmail(input));
  }
});

test('provider errors omit links, recipient details, and provider bodies', async (t) => {
  const secret = 'private-token@example.net';
  t.mock.method(globalThis, 'fetch', async () => new Response(
    JSON.stringify({ name: 'validation_error', message: secret }), { status: 422 },
  ));
  const send = createAuthMailer({ resendApiKey: 're_fixture', emailFrom: sender });
  assert.ok(send);
  await assert.rejects(send({ to: recipient, subject: secret, text: secret }), {
    message: 'Resend could not send transactional email.',
  });
});

test('Health reports host setup without asserting delivery or exposing settings', () => {
  const row = (env: Record<string, string>) => providerHealth(env).find((provider) => provider.provider === 'payload-email');
  assert.equal(row({})?.status, 'unconfigured');
  assert.equal(row({ RESEND_API_KEY: 'fixture-value' })?.status, 'invalid');
  assert.equal(row({ RESEND_API_KEY: 'fixture-value', AUTH_EMAIL_FROM: 'wrong' })?.status, 'invalid');
  const configured = row({ RESEND_API_KEY: 'fixture-value', AUTH_EMAIL_FROM: sender });
  assert.equal(configured?.status, 'configured');
  assert.match(configured?.detail ?? '', /not been checked/);
  assert.ok(!JSON.stringify(configured).includes('example.com'));
  assert.ok(!JSON.stringify(configured).includes('fixture-value'));
});
