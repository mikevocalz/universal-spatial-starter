import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { demoDb as db } from './db.ts';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
const hash = (value: string) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET!)
    .update('atelier-demo:' + value)
    .digest('hex');
const stages = ['Processed', 'On its way', 'Delivered'] as const;
const minutes = [0, 5, 10] as const;
const response = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'private, no-store' } });
export const enabled = () => process.env.ATELIER_DEMO_STORE === 'true';
const smsReady = () =>
  !!(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    (process.env.TWILIO_MESSAGING_SERVICE_SID || process.env.TWILIO_FROM_NUMBER)
  );

export function newDemoCart(req: Request) {
  if (!enabled() || req.headers.get('x-atelier-demo') !== 'cart') return response({}, 404);
  const uuid = randomUUID();
  return response({ id: uuid + '.' + hash(uuid), smsAvailable: smsReady() }, 201);
}
export function receiptKey(id: string): string | null {
  if (!enabled() || !/^[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(id)) return null;
  const [uuid, signature] = id.split('.') as [string, string];
  return timingSafeEqual(Buffer.from(signature), Buffer.from(hash(uuid))) ? hash(id) : null;
}
async function sms(to: string, body: string) {
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const sender = process.env.TWILIO_MESSAGING_SERVICE_SID;
  const form = new URLSearchParams({ To: to, Body: body });
  if (sender) form.set('MessagingServiceSid', sender);
  else form.set('From', process.env.TWILIO_FROM_NUMBER!);
  const res = await fetch('https://api.twilio.com/2010-04-01/Accounts/' + encodeURIComponent(sid) + '/Messages.json', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(8000),
    headers: { authorization: 'Basic ' + Buffer.from(sid + ':' + process.env.TWILIO_AUTH_TOKEN).toString('base64') },
  });
  if (!res.ok) return { status: res.status, sid: null };
  const data = (await res.json()) as { sid: string };
  return { status: res.status, sid: data.sid };
}
async function requestCode(key: string, req: Request, raw: unknown, consent: unknown) {
  if (!smsReady()) return response({ error: 'SMS is unavailable. You can still track the demo here.' }, 503);
  const digits = typeof raw === 'string' ? raw.replace(/[\s()+.-]/g, '') : '';
  const number = /^1?[2-9]\d{9}$/.test(digits) ? '+1' + digits.slice(-10) : '';
  if (!number || consent !== true) return response({ error: 'Enter a US phone number and opt in to delivery texts.' }, 400);
  const code = String(randomInt(100000, 1000000));
  const codeHash = hash(key + code);
  const phoneHash = hash(number);
  const address = req.headers.get('x-vercel-forwarded-for')?.split(',')[0] ?? 'local';
  const ip = hash(address);
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('atelier.demo.sms.limit'))");
    const recent = await client.query(
      `SELECT count(*) FILTER (WHERE phone_hash=$1 AND requested_at>now()-interval '10 minutes') AS recent,
      count(*) FILTER (WHERE phone_hash=$1) AS per_phone, count(*) FILTER (WHERE ip_hash=$2) AS per_ip, count(*) AS total
      FROM payload.demo_sms_requests WHERE requested_at>now()-interval '1 day'`,
      [phoneHash, ip],
    );
    const r = recent.rows[0];
    if (+r.recent || +r.per_phone >= 3 || +r.per_ip >= 12 || +r.total >= 150) {
      await client.query('ROLLBACK');
      return response({ error: 'Please wait before requesting another code.' }, 429);
    }
    const inserted = await client.query(
      `INSERT INTO payload.demo_sms_consent(receipt,phone,phone_hash,ip_hash,code_hash)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT(receipt) DO UPDATE SET code_hash=EXCLUDED.code_hash, requested_at=now(), tries=0, phone=EXCLUDED.phone, phone_hash=EXCLUDED.phone_hash, ip_hash=EXCLUDED.ip_hash
      WHERE demo_sms_consent.verified_at IS NULL AND (demo_sms_consent.phone IS NULL OR (demo_sms_consent.phone_hash=EXCLUDED.phone_hash AND demo_sms_consent.requested_at<now()-interval '10 minutes')) RETURNING receipt`,
      [key, number, phoneHash, ip, codeHash],
    );
    if (inserted.rowCount)
      await client.query('INSERT INTO payload.demo_sms_requests(receipt,phone_hash,ip_hash) VALUES($1,$2,$3)', [key, phoneHash, ip]);
    await client.query('COMMIT');
    if (!inserted.rowCount) return response({ error: 'Use the existing code for this order.' }, 409);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  const sent = await sms(number, 'Atelier demo: your verification code is ' + code + '. It expires in 10 minutes. Reply STOP to opt out.')
    .catch(() => ({ status: 0, sid: null }));
  if (sent.sid) return response({ sent: true });
  if (sent.status >= 400 && sent.status < 500) {
    // Twilio rejected it. Keep the rate-limit record but don't ask for a code that was never sent.
    // Match the original code so a late answer can't clear a newer request or opt-in.
    await db().query(
      'UPDATE payload.demo_sms_consent SET phone=NULL,code_hash=NULL WHERE receipt=$1 AND code_hash=$2 AND verified_at IS NULL',
      [key, codeHash],
    );
    return response({ error: 'The verification text could not be sent. You can continue without texts.' }, 503);
  }
  // A timeout or server error might still have queued the SMS. Keep that code usable without resending.
  return response({ sent: false, pending: true }, 202);
}
async function checkCode(key: string, code: unknown) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return response({ error: 'Enter the six-digit code.' }, 400);
  const found = await db().query(
    `UPDATE payload.demo_sms_consent SET tries=tries+1,
    verified_at=CASE WHEN code_hash=$2 THEN now() ELSE NULL END, code_hash=CASE WHEN code_hash=$2 THEN NULL ELSE code_hash END
    WHERE receipt=$1 AND verified_at IS NULL AND requested_at>now()-interval '10 minutes' AND tries<5 RETURNING verified_at`,
    [key, hash(key + code)],
  );
  return found.rows[0]?.verified_at ? response({ verified: true }) : response({ error: 'That code is incorrect or has expired.' }, 400);
}
export async function demoOrder(req: Request, id: string, customer: string | null = null) {
  const key = receiptKey(id);
  if (!key) return response({}, 404);
  if (req.method === 'GET') {
    const row = (await db().query('SELECT placed_at FROM payload.demo_orders WHERE receipt=$1', [key])).rows[0];
    const elapsed = row ? Date.now() - new Date(row.placed_at).getTime() : 0;
    const consent = (
      await db().query(
        "SELECT verified_at IS NOT NULL AS verified, code_hash IS NOT NULL AND requested_at>now()-interval '10 minutes' AS pending FROM payload.demo_sms_consent WHERE receipt=$1",
        [key],
      )
    ).rows[0];
    return response({
      smsAvailable: smsReady(),
      verified: !!consent?.verified,
      pending: !!consent?.pending,
      stages: row ? stages.map((label, i) => ({ label, done: elapsed >= minutes[i]! * 60000 })) : [],
    });
  }
  const intent = req.headers.get('x-atelier-demo');
  if (!intent || !req.headers.get('content-type')?.startsWith('application/json')) return response({}, 400);
  const data = await req.json().catch(() => null);
  if (!data) return response({}, 400);
  if (intent === 'stop-texts') {
    await db().query('UPDATE payload.demo_sms_consent SET phone=NULL,code_hash=NULL,verified_at=NULL WHERE receipt=$1', [key]);
    return response({ stopped: true });
  }
  if (intent === 'send-code') return requestCode(key, req, data.phone, data.consent);
  if (intent === 'verify-code') return checkCode(key, data.code);
  if (intent !== 'order' || !Array.isArray(data.lines) || !data.lines.length || data.lines.length > 150) return response({}, 400);
  const allowed = new Set(SEED_PRODUCTS.map((p) => p.slug));
  const lines = [];
  for (const line of data.lines) {
    if (
      !line ||
      !allowed.has(line.handle) ||
      typeof line.variant !== 'string' ||
      line.variant.length > 150 ||
      !Number.isInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > 99
    )
      return response({}, 400);
    lines.push({
      handle: line.handle,
      variant: line.variant,
      finish: typeof line.finish === 'string' ? line.finish.slice(0, 100) : '',
      quantity: line.quantity,
    });
  }
  const client = await db().connect();
  let placed: { number: number; createdAt: Date };
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO payload.demo_orders(receipt,lines,user_id) VALUES($1,$2,$3) ON CONFLICT(receipt) DO UPDATE SET receipt=EXCLUDED.receipt RETURNING number,placed_at`,
      [key, JSON.stringify(lines), customer],
    );
    const row = result.rows[0];
    await client.query(
      `INSERT INTO payload.demo_sms_events(receipt,stage,due_at)
      SELECT c.receipt,v.stage,$2::timestamptz + v.delay * interval '1 minute' FROM payload.demo_sms_consent c
      CROSS JOIN (VALUES (0,0),(1,5),(2,10)) AS v(stage,delay)
      WHERE c.receipt=$1 AND c.verified_at IS NOT NULL AND c.phone IS NOT NULL ON CONFLICT DO NOTHING`,
      [key, row.placed_at],
    );
    await client.query('COMMIT');
    placed = { number: Number(row.number), createdAt: row.placed_at };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  await dispatch(key).catch(() => undefined);
  return response(placed);
}
/** Claim before sending. An ambiguous network result needs reconciliation, never an automatic duplicate. */
export async function dispatch(receipt?: string) {
  if (!enabled() || !smsReady()) return 0;
  let sent = 0;
  for (let i = 0; i < (receipt ? 1 : 25); i++) {
    const hit = await db().query(
      `WITH due AS (SELECT e.receipt,e.stage FROM payload.demo_sms_events e JOIN payload.demo_sms_consent consent ON consent.receipt=e.receipt AND consent.phone IS NOT NULL AND consent.verified_at IS NOT NULL WHERE e.state='waiting' AND e.due_at<=now()
      AND ($1::text IS NULL OR e.receipt=$1) AND NOT EXISTS(SELECT 1 FROM payload.demo_sms_events p WHERE p.receipt=e.receipt AND p.stage<e.stage AND p.state<>'sent')
      ORDER BY e.due_at,e.stage LIMIT 1 FOR UPDATE OF e SKIP LOCKED)
      UPDATE payload.demo_sms_events e SET state='sending' FROM due,payload.demo_sms_consent c,payload.demo_orders o
      WHERE (e.receipt,e.stage)=(due.receipt,due.stage) AND c.receipt=e.receipt AND o.receipt=e.receipt AND c.phone IS NOT NULL
      RETURNING e.receipt,e.stage,c.phone,o.number`,
      [receipt ?? null],
    );
    const event = hit.rows[0];
    if (!event) break;
    const result = await sms(
      event.phone,
      'Atelier demo order ' + event.number + ': ' + stages[event.stage] + '. Delivery is simulated. Reply STOP to opt out.',
    ).catch(() => ({ status: 0, sid: null }));
    const state = result.sid ? 'sent' : result.status === 429 ? 'waiting' : 'needs_review';
    await db().query(
      "UPDATE payload.demo_sms_events SET state=$3,provider_id=$4,due_at=CASE WHEN $3='waiting' THEN now()+interval '5 minutes' ELSE due_at END WHERE receipt=$1 AND stage=$2",
      [event.receipt, event.stage, state, result.sid],
    );
    if (result.sid) sent++;
  }
  return sent;
}
export async function expireDemoPhones() {
  await db().query("DELETE FROM payload.demo_sms_requests WHERE requested_at<now()-interval '1 day'");
  await db().query(
    "UPDATE payload.demo_sms_consent SET phone=NULL,code_hash=NULL WHERE phone IS NOT NULL AND requested_at<now()-interval '24 hours'",
  );
  await db().query("DELETE FROM payload.demo_sms_consent WHERE requested_at<now()-interval '7 days'");
}

export async function demoOrderHistory(customer: string | null) {
  if (!enabled()) return response({}, 404);
  if (!customer) return response({}, 401);
  const rows = await db().query(
    'SELECT number,placed_at,lines FROM payload.demo_orders WHERE user_id=$1 ORDER BY placed_at DESC LIMIT 100',
    [customer],
  );
  return response({ orders: rows.rows.map(demoOrderView) });
}

export function demoOrderView(row: { number: string | number; placed_at: string | Date; lines: unknown }) {

    const elapsed = Date.now() - new Date(row.placed_at).getTime();
    const items = (row.lines as { handle: string; finish?: string; quantity: number }[]).map((line) => {
      const product = SEED_PRODUCTS.find((p) => p.slug === line.handle);
      return {
        title: product?.title || line.handle,
        finish: line.finish ?? null,
        quantity: line.quantity,
        total: ((product?.priceFromUSDCents ?? 0) * line.quantity) / 100,
      };
    });
    return {
      number: String(row.number),
      date: row.placed_at,
      items,
      status: stages[elapsed >= minutes[2] * 60000 ? 2 : elapsed >= minutes[1] * 60000 ? 1 : 0],
    };
}
