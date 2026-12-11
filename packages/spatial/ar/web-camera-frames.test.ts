import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { ViroArSession, type ViroSceneApi } from '@reactvision/viro-web-renderer';

function frameHarness(t: TestContext, preferVideoFrameCallbacks = true) {
  let now = 0;
  let nextFrame = 0;
  let samples = 0;
  let animationLoops = 0;
  let pendingWatch: (() => void) | undefined;
  const pendingFrames = new Map<number, () => void>();
  const video = {
    requestVideoFrameCallback(callback: () => void) {
      pendingFrames.set(++nextFrame, callback);
      return nextFrame;
    },
    cancelVideoFrameCallback(id: number) { pendingFrames.delete(id); },
    pause() {},
    removeAttribute() {},
    load() {},
    remove() {},
  };
  const sceneApi = { getRootNode: () => 0 } as unknown as ViroSceneApi;
  const session = new ViroArSession({ sceneApi, preferVideoFrameCallbacks });
  // Drive the patched host without a DOM camera, renderer or SLAM solve.
  const host = session as unknown as {
    video: typeof video;
    running: boolean;
    processFrame(): void;
    loop(): void;
    startLiveFrameLoop(source: typeof video): void;
  };
  Object.assign(host, {
    video, running: true,
    processFrame: () => { samples++; },
    loop: () => { animationLoops++; },
  });
  const documentBefore = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { visibilityState: 'visible' } });
  t.after(() => {
    if (documentBefore) Object.defineProperty(globalThis, 'document', documentBefore);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  t.mock.method(performance, 'now', () => now);
  t.mock.method(globalThis, 'setTimeout', (callback: () => void) => { pendingWatch = callback; return 1; });
  t.mock.method(globalThis, 'clearTimeout', () => { pendingWatch = undefined; });
  host.startLiveFrameLoop(video);
  return {
    session, pendingFrames,
    stats: () => ({ samples, animationLoops, watchdog: !!pendingWatch }),
    frame(time: number) {
      now = time;
      const entry = pendingFrames.entries().next().value;
      assert.ok(entry);
      pendingFrames.delete(entry[0]);
      entry[1]();
    },
    watch(time: number) {
      now = time;
      const callback = pendingWatch;
      assert.ok(callback);
      pendingWatch = undefined;
      callback();
    },
  };
}

test('the XR tracker runs once per camera callback and cancels its work on close', t => {
  const h = frameHarness(t);
  assert.equal(h.pendingFrames.size, 1);
  assert.deepEqual(h.stats(), { samples: 0, animationLoops: 0, watchdog: true });
  h.frame(30);
  h.frame(64);
  h.frame(97);
  h.watch(350);
  assert.equal(h.pendingFrames.size, 1);
  assert.deepEqual(h.stats(), { samples: 3, animationLoops: 0, watchdog: true });
  h.session.stop();
  assert.equal(h.pendingFrames.size, 0);
  assert.deepEqual(h.stats(), { samples: 3, animationLoops: 0, watchdog: false });
});

test('hidden video callback stalls fall back to display cadence without running both loops', t => {
  const h = frameHarness(t);
  h.watch(350);
  assert.equal(h.pendingFrames.size, 0);
  assert.deepEqual(h.stats(), { samples: 0, animationLoops: 1, watchdog: false });
  h.session.stop();
});

test('other Viro sessions keep the default display-loop path', t => {
  const h = frameHarness(t, false);
  assert.equal(h.pendingFrames.size, 0);
  assert.deepEqual(h.stats(), { samples: 0, animationLoops: 1, watchdog: false });
  h.session.stop();
});
