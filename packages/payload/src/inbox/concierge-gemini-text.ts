type Turn = { role: 'user' | 'model'; text: string };
type Input = { turns: readonly Turn[]; language: string | 'auto'; signal?: AbortSignal };

const MAX_TURN = 2000;
const MAX_CONTEXT = 16_000;
const MAX_RESPONSE = 64 * 1024;
const MAX_REPLY = 2000;
const MODEL = /^gemini-[a-z0-9][a-z0-9.-]{1,78}$/;
const SYSTEM = 'You are the single Atelier AI concierge. Answer in the current customer language unless a preferred language is explicitly set. Do not invent prices, stock, bookings, ticket availability or completed actions. Without verified store data, say what you cannot verify. Do not ask for payment-card details.';

type ConciergeTextCode = 'invalid-input' | 'unavailable' | 'blocked' | 'invalid-response';

export class ConciergeTextError extends Error {
  readonly code: ConciergeTextCode;
  constructor(code: ConciergeTextCode) {
    super(code);
    this.code = code;
    this.name = 'ConciergeTextError';
  }
}

function instructions(language: string): string {
  if (language === 'auto') return SYSTEM;
  try {
    if (language.length > 64) throw new Error();
    const [tag] = Intl.getCanonicalLocales(language);
    if (!tag) throw new Error();
    return SYSTEM + ' The verified preferred language tag is ' + tag + '.';
  } catch { throw new ConciergeTextError('invalid-input'); }
}

async function limitedJson(response: Response): Promise<unknown> {
  if (!response.body || Number(response.headers.get('content-length')) > MAX_RESPONSE) {
    await response.body?.cancel().catch(() => undefined);
    throw new ConciergeTextError('invalid-response');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let value = '';
  let bytes = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      bytes += next.value.byteLength;
      if (bytes > MAX_RESPONSE) throw new ConciergeTextError('invalid-response');
      value += decoder.decode(next.value, { stream: true });
    }
    return JSON.parse(value + decoder.decode()) as unknown;
  } catch {
    await reader.cancel().catch(() => undefined);
    throw new ConciergeTextError('invalid-response');
  } finally { reader.releaseLock(); }
}

function object(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

/** Server-only. The caller must authenticate and authorize ownership, bound
 * per-customer usage and load consented context from its own storage first.
 * No request data can choose a key, provider, URL, tools or model. */
export function createGeminiConciergeText(options: { apiKey: string; model: string; fetch?: typeof fetch }) {
  if (!options.apiKey.trim() || !MODEL.test(options.model)) throw new ConciergeTextError('unavailable');
  const transport = options.fetch ?? fetch;
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(options.model) + ':generateContent';
  const requestHeaders = { 'Content-Type': 'application/json', 'x-goog-api-key': options.apiKey };
  return async ({ turns, language, signal }: Input): Promise<string> => {
    if (turns.length < 1 || turns.length > 12 || turns.at(-1)?.role !== 'user' ||
        turns.some((turn, index) => turn.role !== (index % 2 === 0 ? 'user' : 'model') ||
          typeof turn.text !== 'string' || !turn.text.trim() || turn.text.length > MAX_TURN) ||
        turns.reduce((length, turn) => length + turn.text.length, 0) > MAX_CONTEXT) throw new ConciergeTextError('invalid-input');

    const systemInstruction = instructions(language);
    const timeout = AbortSignal.timeout(12_000);
    let response: Response;
    try {
      response = await transport(url, {
        method: 'POST', cache: 'no-store', redirect: 'error', headers: requestHeaders,
        signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: turns.map((turn) => ({ role: turn.role, parts: [{ text: turn.text }] })),
          generationConfig: { candidateCount: 1, maxOutputTokens: 512, responseMimeType: 'text/plain' },
        }),
      });
    } catch { throw new ConciergeTextError('unavailable'); }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      // No transparent retry: the upstream may already have billed a turn.
      throw new ConciergeTextError('unavailable');
    }

    const payload = object(await limitedJson(response));
    if (!payload) throw new ConciergeTextError('invalid-response');
    if (object(payload.promptFeedback)?.blockReason) throw new ConciergeTextError('blocked');
    const candidate = Array.isArray(payload.candidates) && payload.candidates.length === 1 ? object(payload.candidates[0]) : null;
    if (!candidate) throw new ConciergeTextError('invalid-response');
    if (candidate.finishReason === 'SAFETY' || candidate.finishReason === 'RECITATION') throw new ConciergeTextError('blocked');
    if (candidate.finishReason !== 'STOP') throw new ConciergeTextError('invalid-response');
    const parts = object(candidate.content)?.parts;
    if (!Array.isArray(parts)) throw new ConciergeTextError('invalid-response');
    const reply = parts.map((part) => object(part)).filter((part) => part?.thought !== true)
      .map((part) => typeof part?.text === 'string' ? part.text : '').join('').trim();
    if (!reply || reply.length > MAX_REPLY) throw new ConciergeTextError('invalid-response');
    return reply;
  };
}
