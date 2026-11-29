import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { followSystemScheme, type SchemeQuery } from './root-theme.ts';

function fakeQuery(): SchemeQuery & { fire: () => void; listeners: number } {
  const listeners = new Set<() => void>();
  return {
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
    fire: () => listeners.forEach((listener) => listener()),
    get listeners() {
      return listeners.size;
    },
  };
}

describe('followSystemScheme', () => {
  it('re-resolves the root theme as auto when the system scheme changes', () => {
    const calls: string[] = [];
    const query = fakeQuery();
    const stop = followSystemScheme({ autoMode: true, setTheme: (theme) => calls.push(theme) }, query);
    query.fire();
    query.fire();
    assert.deepEqual(calls, ['auto', 'auto']);
    stop();
    assert.equal(query.listeners, 0);
  });

  it('leaves an explicit light or dark choice alone', () => {
    const calls: string[] = [];
    const query = fakeQuery();
    followSystemScheme({ autoMode: false, setTheme: (theme) => calls.push(theme) }, query);
    query.fire();
    assert.deepEqual(calls, []);
    assert.equal(query.listeners, 0);
  });

  it('does nothing without matchMedia', () => {
    assert.doesNotThrow(() => followSystemScheme({ autoMode: true, setTheme: () => {} }, undefined)());
  });
});
