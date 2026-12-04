import assert from 'node:assert/strict';
import test from 'node:test';
import { ASSIST_LIMITS, runJournalAssist } from './ai-assist.ts';

const story = { title: 'Oak in daylight', deck: '', excerpt: '', sections: [{ heading: 'Morning', paragraph: 'White oak warms as the sun moves.' }] };
const reply = (value: unknown, status = 200) => async (_url: string, init: RequestInit) => {
  calls.push(init);
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] }), { status });
};
let calls: RequestInit[] = [];
test.beforeEach(() => { calls = []; });

test('no key means no provider call and a clear 503', async () => {
  const result = await runJournalAssist('excerpt', story, '', { apiKey: undefined, fetch: reply({}) });
  assert.deepEqual(result, { ok: false, status: 503, message: 'Writing help is not configured.' });
  assert.equal(calls.length, 0);
});

test('excerpt request is bounded and sends the key in a header, not the URL', async () => {
  let url = '';
  const result = await runJournalAssist('excerpt', story, '', { apiKey: 'test-key', model: 'gemini-test',
    fetch: async (target, init) => { url = target; return reply({ excerpt: 'Oak, read by the hour.' })(target, init); } });
  assert.deepEqual(result, { ok: true, task: 'excerpt', excerpt: 'Oak, read by the hour.' });
  assert.ok(url.endsWith('/models/gemini-test:generateContent'));
  assert.doesNotMatch(url, /test-key/);
  const headers = new Headers(calls[0]!.headers);
  assert.equal(headers.get('x-goog-api-key'), 'test-key');
  const body = JSON.parse(String(calls[0]!.body));
  assert.equal(body.generationConfig.maxOutputTokens, ASSIST_LIMITS.outputTokens);
});

test('translation must keep every section and a valid language', async () => {
  assert.equal((await runJournalAssist('translate', story, 'not a tag', { apiKey: 'k', fetch: reply({}) })).ok, false);
  assert.equal(calls.length, 0);
  const short = await runJournalAssist('translate', story, 'es', { apiKey: 'k', fetch: reply({ title: 'Roble', sections: [] }) });
  assert.equal(short.ok, false);
  const full = await runJournalAssist('translate', story, 'es', { apiKey: 'k',
    fetch: reply({ title: 'Roble a la luz', deck: '', excerpt: '', sections: [{ heading: 'Mañana', paragraph: 'El roble blanco se calienta.' }] }) });
  assert.ok(full.ok && full.task === 'translate' && full.story.sections[0]!.heading === 'Mañana');
});

test('provider failures and unusable replies become editor-facing errors', async () => {
  assert.equal((await runJournalAssist('excerpt', story, '', { apiKey: 'k', fetch: reply({}, 500) })).ok, false);
  assert.equal((await runJournalAssist('excerpt', story, '', { apiKey: 'k', fetch: reply({ excerpt: '' }) })).ok, false);
  const thrown = await runJournalAssist('excerpt', story, '', { apiKey: 'k', fetch: async () => { throw new Error('timeout'); } });
  assert.deepEqual(thrown, { ok: false, status: 504, message: 'Writing help did not answer in time. Try again.' });
  assert.equal((await runJournalAssist('excerpt', { title: '', sections: [] }, '', { apiKey: 'k', fetch: reply({}) })).ok, false);
});
