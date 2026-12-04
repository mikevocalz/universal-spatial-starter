import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGeminiConciergeText } from './concierge-gemini-text.ts';

const opts = { apiKey: 'synthetic-test-key', model: 'gemini-fixture' };
const input = { language: 'es-mx', turns: [{ role: 'user', text: '¿Hay mesas?' }] } as const;
const result = (parts: unknown[]) => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts } }] });

test('uses only configured server credentials and the normal Gemini text request', async () => {
  const provider = createGeminiConciergeText({ ...opts, fetch: async (url, init) => {
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-fixture:generateContent');
    assert.equal(init?.method, 'POST');
    assert.equal(init?.redirect, 'error');
    assert.equal(new Headers(init?.headers).get('x-goog-api-key'), opts.apiKey);
    assert.ok(init?.signal instanceof AbortSignal);
    const body = JSON.parse(String(init?.body));
    assert.match(body.systemInstruction.parts[0].text, /es-MX/);
    assert.deepEqual(body.contents, [{ role: 'user', parts: [{ text: '¿Hay mesas?' }] }]);
    assert.equal(body.generationConfig.maxOutputTokens, 512);
    assert.equal(Object.hasOwn(body, 'tools'), false);
    return result([{ thought: true, text: 'do not share reasoning' }, { text: 'Puedo ayudarte a buscar.' }]);
  } });
  assert.equal(await provider(input), 'Puedo ayudarte a buscar.');
});

test('invalid turns are refused without a request, and upstream errors are sanitized without retry', async () => {
  let calls = 0;
  const provider = createGeminiConciergeText({ ...opts, fetch: async () => {
    calls++;
    return new Response('private upstream detail ' + opts.apiKey, { status: 429 });
  } });
  await assert.rejects(provider({ ...input, language: 'unknown prompt injection' }), { message: 'invalid-input' });
  await assert.rejects(provider({ ...input, turns: [{ role: 'model', text: 'not a customer turn' }] }), { message: 'invalid-input' });
  assert.equal(calls, 0);
  await assert.rejects(provider(input), { message: 'unavailable' });
  assert.equal(calls, 1);
});

test('blocked, malformed, truncated or oversized outputs are not displayed as replies', async () => {
  for (const [response, code] of [
    [Response.json({ promptFeedback: { blockReason: 'SAFETY' } }), 'blocked'],
    [Response.json({ candidates: [{ finishReason: 'MAX_TOKENS' }] }), 'invalid-response'],
    [result([{ functionCall: { name: 'checkout' } }]), 'invalid-response'],
    [new Response('x'.repeat(70000)), 'invalid-response'],
  ] as const) {
    const provider = createGeminiConciergeText({ ...opts, fetch: async () => response });
    await assert.rejects(provider(input), { message: code });
  }
});
