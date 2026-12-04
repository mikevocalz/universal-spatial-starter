import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deferredDriver, DriverWait } from './deferred-driver.ts';

test('the driver is lazy and concurrent subscribers share one import', async () => {
  let calls = 0;
  const value = { create: () => null };
  const driver = deferredDriver(async () => {
    calls += 1;
    return value;
  });
  assert.equal(driver.current(), undefined);
  assert.equal(calls, 0);
  const first = driver.load();
  assert.equal(driver.load(), first);
  assert.equal(await first, value);
  assert.equal(driver.current(), value);
  assert.equal(calls, 1);
});

test('a failed import does not schedule a callback and can be retried', async () => {
  let calls = 0;
  let callbacks = 0;
  const driver = deferredDriver(async () => {
    if (++calls === 1) throw new Error('chunk unavailable');
    return 'driver';
  });
  const wait = new DriverWait();
  wait.run(driver.load, () => { callbacks += 1; });
  await driver.load();
  assert.equal(callbacks, 0);
  wait.run(driver.load, () => { callbacks += 1; });
  await driver.load();
  assert.equal(callbacks, 1);
  assert.equal(calls, 2);
});

test('unmount and target replacement invalidate outstanding work', async () => {
  let resolve!: (driver: string) => void;
  const pending = new Promise<string>((done) => { resolve = done; });
  const driver = deferredDriver(() => pending);
  const mounted = new DriverWait();
  const detached = new DriverWait();
  const resumed: string[] = [];
  mounted.run(driver.load, () => resumed.push('original target'));
  detached.run(driver.load, () => resumed.push('unmounted'));
  mounted.cancel();
  detached.cancel();
  mounted.run(driver.load, () => resumed.push('replacement target'));
  mounted.run(driver.load, () => resumed.push('duplicate render'));
  resolve('driver');
  await driver.load();
  assert.deepEqual(resumed, ['replacement target']);
});
