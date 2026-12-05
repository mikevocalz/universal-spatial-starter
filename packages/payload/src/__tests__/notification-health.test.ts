import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { notificationProviderHealth } from '../admin/notification-health.ts';

// Made-up values, built in parts so no key-shaped literal sits in the source.
const KEY = ['sk', 'fake', 'medusa', 'admin', 'key'].join('_');
const ENV = { MEDUSA_BACKEND_URL: 'https://medusa.example.com/some/path', MEDUSA_ADMIN_API_KEY: KEY };

function answering(status: number, body: unknown) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const impl = async (url: string, init: { headers: Record<string, string> }) => {
    calls.push({ url, headers: init.headers });
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  };
  return { impl, calls };
}

const byProvider = (rows: Awaited<ReturnType<typeof notificationProviderHealth>>) => Object.fromEntries(rows.map((row) => [row.provider, row]));

describe('admin Health: notification channels', () => {
  it('asks Medusa with the admin key and shows its states for Twilio, Resend and Expo push', async () => {
    const medusa = answering(200, {
      dispatch: true,
      channels: [
        { channel: 'sms', status: 'configured', detail: 'Sends through a Messaging Service.' },
        { channel: 'email', status: 'invalid', detail: 'Also set BUSINESS_NOTIFICATION_EMAIL_FROM.' },
        { channel: 'push', status: 'unconfigured', detail: 'Set BUSINESS_NOTIFICATION_PUSH_ENABLED=true to send pushes.' },
      ],
    });
    const rows = byProvider(await notificationProviderHealth(ENV, medusa.impl));
    assert.equal(medusa.calls[0]?.url, 'https://medusa.example.com/admin/notifications/health');
    assert.equal(medusa.calls[0]?.headers.authorization, `Basic ${KEY}`);
    assert.equal(rows.twilio?.status, 'configured');
    assert.equal(rows.resend?.status, 'invalid');
    assert.equal(rows['expo-push']?.status, 'unconfigured');
    assert.equal(rows.twilio?.dashboardUrl, 'https://console.twilio.com/');
    assert.ok(!JSON.stringify(rows).includes(KEY));
  });

  it('says sending is off when Medusa has a provider but dispatch is not switched on', async () => {
    const medusa = answering(200, { dispatch: false, channels: [{ channel: 'sms', status: 'configured', detail: 'Sends from TWILIO_FROM_NUMBER.' }] });
    const rows = byProvider(await notificationProviderHealth(ENV, medusa.impl));
    assert.match(rows.twilio?.detail ?? '', /Sending stays off until/);
    assert.equal(rows.resend?.status, 'unknown');
  });

  it('distinguishes stored signed-receipt evidence from current delivery', async () => {
    const response = { dispatch: true, channels: [{ channel: 'email', status: 'configured', detail: 'Sender settings are present.' }] };
    for (const [value, expected] of [
      ['observed', /matched a stored delivery.*does not verify delivery now/],
      ['not_observed', /No signed receipt has matched/],
      ['off', /^Sender settings are present\.$/],
      [{ provider: 'never display this' }, /^Sender settings are present\.$/],
    ] as const) {
      const medusa = answering(200, { ...response, resendReceipts: value });
      const rows = byProvider(await notificationProviderHealth(ENV, medusa.impl));
      assert.match(rows.resend?.detail ?? '', expected);
    }
  });

  it('keeps malformed Health responses from taking down the dashboard', async () => {
    for (const body of [null, false, 'warming up', [], {}]) {
      const rows = await notificationProviderHealth(ENV, answering(200, body).impl);
      assert.equal(rows.length, 3);
      assert.ok(rows.every((row) => row.status === 'unknown'));
    }
    const rows = byProvider(await notificationProviderHealth(ENV, answering(200, {
      dispatch: true,
      channels: [null, 'email', undefined, { channel: 'email', status: 'configured', detail: 'Sender settings are present.' }],
    }).impl));
    assert.equal(rows.resend?.status, 'configured');
    assert.equal(rows.twilio?.status, 'unknown');
    assert.equal(rows['expo-push']?.status, 'unknown');
  });

  it('does not report an ambiguous duplicate channel as configured', async () => {
    const rows = byProvider(await notificationProviderHealth(ENV, answering(200, {
      dispatch: true,
      channels: [{ channel: 'email', status: 'configured' }, { channel: 'email', status: 'invalid' }],
    }).impl));
    assert.equal(rows.resend?.status, 'unknown');
  });

  it('says "unknown", never "configured", when Medusa cannot be asked or answers something else', async () => {
    const unset = await notificationProviderHealth({});
    assert.deepEqual([...new Set(unset.map((row) => row.status))], ['unknown']);
    assert.match(unset[0]?.detail ?? '', /MEDUSA_ADMIN_API_KEY/);
    const refused = await notificationProviderHealth(ENV, answering(401, {}).impl);
    assert.match(refused[0]?.detail ?? '', /refused the check \(401\)\. Check MEDUSA_ADMIN_API_KEY/);
    const down = await notificationProviderHealth(ENV, async () => {
      throw new Error('connect ECONNREFUSED');
    });
    assert.match(down[0]?.detail ?? '', /^Medusa did not answer\./);
    const odd = await notificationProviderHealth(ENV, answering(200, { channels: [{ channel: 'sms', status: 'great' }] }).impl);
    assert.equal(odd[0]?.status, 'unknown');
    const hostile = await notificationProviderHealth({ ...ENV, MEDUSA_BACKEND_URL: 'javascript:alert(1)' });
    assert.equal(hostile[0]?.status, 'unknown');
  });
});
