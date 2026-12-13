// Run from the checkout installed on the simulator. Only isolated test data.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { ATELIER_TEST_DATABASE_URL, SOURCE_ID, TARGET_ID, TARGET_TIME, INSTALLED_SHA } = process.env;
const url = new URL(ATELIER_TEST_DATABASE_URL);
assert(['postgres:', 'postgresql:'].includes(url.protocol));
assert(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert(/^\/[a-z0-9_]+_test$/.test(url.pathname) && !url.search && !url.hash);
assert([SOURCE_ID, TARGET_ID].every(id => /^[1-9]\d{0,8}$/.test(id)) && SOURCE_ID !== TARGET_ID);
assert(/^([1-9]|1[012]):[0-5]\d$/.test(TARGET_TIME));
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
assert.equal(INSTALLED_SHA, sha, 'Supply the installed test build commit');
const { Client } = createRequire(new URL('../../packages/payload/package.json', import.meta.url))('pg');
const db = new Client({ connectionString: url.href, statement_timeout: 5000 });
const out = mkdtempSync(join(tmpdir(), 'consultations-'));
console.log('Evidence directory', out);
function run(flow) {
  const path = fileURLToPath(new URL(flow + '.yaml', import.meta.url));
  execFileSync('maestro', ['test', '-e', 'TIME=.*at ' + TARGET_TIME + '.*', path],
    { cwd: out, stdio: 'inherit', env: { PATH: process.env.PATH, HOME: process.env.HOME,
      ...Object.fromEntries(['ANDROID_HOME', 'JAVA_HOME', 'ANDROID_SDK_ROOT'].filter(k => process.env[k]).map(k => [k, process.env[k]])) } });
}
await db.connect();
try {
  const read = async id => (await db.query('SELECT * FROM payload.consultation_slots WHERE id=$1', [id])).rows[0];
  const source = await read(SOURCE_ID);
  const target = await read(TARGET_ID);
  assert.equal(source.status, 'booked');
  assert(source.customer_id && source.conversation_id);
  assert.equal(target.status, 'open');
  assert.equal(target.staff_id, source.staff_id);
  assert(target.starts_at > new Date() && source.starts_at > new Date());
  const countMoves = async () => (await db.query(
    "SELECT id FROM payload.scheduling_events WHERE type='appointment.moved' AND from_slot_id=$1 AND slot_id=$2",
    [SOURCE_ID, TARGET_ID])).rowCount;
  const before = await countMoves();
  run('select');
  // Invalidate only the selected test offer. Keep its clock label stable.
  const update = await db.query(
    "UPDATE payload.consultation_slots SET revision=revision+1 WHERE id=$1 AND revision=$2 AND status='open' AND staff_id=$3",
    [TARGET_ID, target.revision, source.staff_id]);
  assert.equal(update.rowCount, 1);
  run('retry');
  assert.equal((await read(SOURCE_ID)).status, 'open');
  const saved = await read(TARGET_ID);
  assert.equal(saved.status, 'booked');
  assert.equal(saved.customer_id, source.customer_id);
  assert.equal(saved.conversation_id, source.conversation_id);
  assert.equal(await countMoves(), before + 1);
  writeFileSync(join(out, 'result.json'), JSON.stringify({ sha, verifiedAt: new Date(), moves: 1 }));
} finally {
  await db.end();
}
