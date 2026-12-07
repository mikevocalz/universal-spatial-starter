import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { test } from 'node:test';
import { readDemoTwilio } from '../demo/twilio-config.ts';

test('the API key authenticates while the account SID and Messaging Service select the sender', () => {
  const settings = readDemoTwilio({
    TWILIO_ACCOUNT_SID: ' demo-account ', TWILIO_API_KEY: 'key', TWILIO_API_SECRET: 'secret',
    TWILIO_AUTH_TOKEN: 'old', TWILIO_MESSAGING_SERVICE_SID: 'service', TWILIO_FROM_NUMBER: '+12025550101',
  });
  assert.deepEqual(settings, {
    accountSid: 'demo-account', sender: { field: 'MessagingServiceSid', value: 'service' },
    authorization: 'Basic ' + Buffer.from('key:secret').toString('base64'),
  });
});

test('legacy auth and a direct sender still work', () => {
  const settings = readDemoTwilio({ TWILIO_ACCOUNT_SID: 'acct', TWILIO_AUTH_TOKEN: 'token', TWILIO_FROM_NUMBER: '+12025550101' });
  assert.equal(settings?.authorization, 'Basic ' + Buffer.from('acct:token').toString('base64'));
  assert.deepEqual(settings?.sender, { field: 'From', value: '+12025550101' });
});

test('the demo does not enable SMS without a complete credential and an explicit sender', () => {
  const base = { TWILIO_ACCOUNT_SID: 'acct', TWILIO_API_KEY: 'key', TWILIO_API_SECRET: 'secret' };
  assert.equal(readDemoTwilio(base), undefined);
  assert.equal(readDemoTwilio({ ...base, TWILIO_API_SECRET: '', TWILIO_FROM_NUMBER: '+12025550101' }), undefined);
  assert.equal(readDemoTwilio({ ...base, TWILIO_FROM_NUMBER: '  ' }), undefined);
});
