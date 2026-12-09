import type { Endpoint, PayloadRequest } from 'payload';
import { readRole, readUserId } from '../access/roles.ts';
import { fail, json, readBody, text } from './http.ts';
import { ConciergeTextError, createGeminiConciergeText } from './concierge-gemini-text.ts';
import { createConciergeTextStore, type ConciergePool } from './concierge-text-store.ts';
import { conciergeTextAudience } from './concierge-text-audience.ts';

const KEY = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
function setup(env: NodeJS.ProcessEnv) {
  const dailyLimit = Number(env.ATELIER_CONCIERGE_TEXT_DAILY_LIMIT);
  const customerIds = conciergeTextAudience(env);
  // Only new code knows the demo switch, so older deployments cannot be activated by it.
  const enabled = env.ATELIER_DEMO_STORE === 'true'
    ? env.ATELIER_CONCIERGE_PRIVATE_TEXT_DEMO_ENABLED
    : env.ATELIER_CONCIERGE_TEXT_ENABLED;
  if (enabled !== 'true' || !env.ATELIER_GEMINI_API_KEY ||
      !env.ATELIER_GEMINI_TEXT_MODEL || customerIds === undefined ||
      !Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 1000) return undefined;
  try {
    return { customerIds, dailyLimit, generate: createGeminiConciergeText({ apiKey: env.ATELIER_GEMINI_API_KEY, model: env.ATELIER_GEMINI_TEXT_MODEL }) };
  } catch { return undefined; }
}
type Setup = NonNullable<ReturnType<typeof setup>>;

export function conciergeTextEndpoints(
  readSetup: () => Setup | undefined = () => setup(process.env),
  getPool: (req: PayloadRequest) => ConciergePool | undefined = (req) => req.payload.db.pool,
): Endpoint[] {
  const endpoint = (method: 'get' | 'post' | 'delete', run: (req: PayloadRequest, user: number, settings: Setup | undefined) => Promise<Response>): Endpoint => ({
    path: '/atelier-concierge/text',
    method,
    async handler(req) {
      const user = req.user;
      if (user?.collection !== 'users' || readRole(user) !== 'customer') return fail(401, 'Sign in as a customer first.');
      const id = Number(readUserId(user));
      if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) return fail(401, 'Sign in as a customer first.');
      try {
        // Customers can still clear their own history after demo access is revoked.
        if (method === 'delete') return await run(req, id, undefined);
        const settings = readSetup();
        const canUseText = settings && (settings.customerIds === null || settings.customerIds.has(id));
        return await run(req, id, canUseText ? settings : undefined);
      } catch {
        // Never log prompts, response text, keys or provider error bodies.
        return fail(503, 'Atelier Concierge is unavailable right now.');
      }
    },
  });

  return [
    endpoint('get', async (req, user, settings) => {
      if (!settings) return json({ available: false, turns: [] });
      const pool = getPool(req);
      return pool ? json({ available: true, turns: await createConciergeTextStore(pool).history(user) })
        : fail(503, 'Atelier Concierge is unavailable right now.');
    }),
    endpoint('post', async (req, user, settings) => {
      if (!settings) return fail(503, 'Atelier Concierge is unavailable right now.');
      const body = await readBody(req);
      if (!body.ok) return body.response;
      const prompt = text(body.value.prompt, 2000);
      const key = body.value.requestId;
      let language: string | undefined = 'auto';
      if (body.value.language !== 'auto') {
        if (typeof body.value.language !== 'string' || body.value.language.length > 64) language = undefined;
        else { try { [language] = Intl.getCanonicalLocales(body.value.language); } catch { language = undefined; } }
      }
      if (!prompt || !language || typeof key !== 'string' || !KEY.test(key) || body.value.consent !== true) {
        return fail(400, 'Add a message and confirm that you want AI to process it.');
      }
      const pool = getPool(req);
      if (!pool) return fail(503, 'Atelier Concierge is unavailable right now.');
      const store = createConciergeTextStore(pool);
      const claim = await store.reserve(user, key, prompt, language, settings.dailyLimit);
      if (claim.state === 'answered') return json({ turn: claim.turn });
      if (claim.state === 'limited') return fail(429, 'The concierge has reached its daily limit.');
      if (claim.state === 'pending') return fail(409, 'Wait for the current concierge reply, then reload the history.');
      if (claim.state !== 'reserved') return fail(409, 'This concierge message cannot be repeated.');
      let reply: string;
      try {
        reply = await settings.generate({
          language,
          signal: req.signal,
          turns: [...claim.history.flatMap((turn) => [
            { role: 'user' as const, text: turn.prompt }, { role: 'model' as const, text: turn.reply },
          ]), { role: 'user', text: prompt }],
        });
      } catch (err) {
        await store.fail(user, key);
        return err instanceof ConciergeTextError && err.code === 'blocked'
          ? fail(422, 'The concierge could not answer that message.')
          : fail(503, 'The concierge did not return a reply.');
      }
      const turn = await store.finish(user, key, reply);
      return turn ? json({ turn }, 201) : fail(409, 'This concierge message is no longer available.');
    }),
    endpoint('delete', async (req, user) => {
      const pool = getPool(req);
      if (!pool) return fail(503, 'Atelier Concierge is unavailable right now.');
      await createConciergeTextStore(pool).clear(user);
      return json({ cleared: true });
    }),
  ];
}
