import type { Endpoint } from 'payload';
import { readRole } from '../access/roles.ts';
import { privateJson } from './editorial.ts';

// Editorial writing help from Gemini. The endpoint only returns a suggestion:
// it never saves, approves or publishes, so an editor reviews every word.
// Nothing calls the provider on page render, autosave or admin load.

export type AssistTask = 'excerpt' | 'translate';
export type StoryText = { title: string; deck: string; excerpt: string; sections: { heading: string; paragraph: string }[] };
export type AssistResult =
  | { ok: true; task: 'excerpt'; excerpt: string }
  | { ok: true; task: 'translate'; language: string; story: StoryText }
  | { ok: false; status: number; message: string };

type Fetch = (url: string, init: RequestInit) => Promise<Response>;
export type AssistOptions = { apiKey: string | undefined; model?: string; fetch?: Fetch; timeoutMs?: number };

/** Upper bounds on one request, so a long story cannot run up the bill. */
export const ASSIST_LIMITS = { inputChars: 24_000, outputTokens: 2_048 } as const;
// Google's alias for its current low-cost Flash-Lite model; older pinned
// names such as gemini-2.5-flash are closed to new API keys.
const DEFAULT_MODEL = 'gemini-flash-lite-latest';
const LANGUAGE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const str = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function storyText(input: unknown): StoryText {
  const doc = record(input);
  return {
    title: str(doc.title, 150), deck: str(doc.deck, 240), excerpt: str(doc.excerpt, 400),
    sections: (Array.isArray(doc.sections) ? doc.sections : []).slice(0, 80).map((section) => {
      const { heading, paragraph } = record(section);
      return { heading: str(heading, 180), paragraph: str(paragraph, 3200) };
    }),
  };
}

function prompt(task: AssistTask, story: StoryText, language: string) {
  const source = JSON.stringify(story).slice(0, ASSIST_LIMITS.inputChars);
  if (task === 'excerpt') {
    return 'You help the editors of Atelier Journal, a furniture and interiors publication. ' +
      'Write one excerpt of at most 300 characters for the story below. Use only facts in the story; ' +
      'do not invent quotes, prices, product details or people. Reply with JSON {"excerpt": string}.\n\n' + source;
  }
  return `Translate this Atelier Journal story into the language with BCP 47 tag "${language}". ` +
    'Keep the meaning, names and section order; add nothing. Reply with JSON ' +
    '{"title": string, "deck": string, "excerpt": string, "sections": [{"heading": string, "paragraph": string}]}.\n\n' + source;
}

/** Calls Gemini once and validates the reply's shape before returning it. */
export async function runJournalAssist(task: AssistTask, input: unknown, language: string, options: AssistOptions): Promise<AssistResult> {
  if (!options.apiKey) return { ok: false, status: 503, message: 'Writing help is not configured.' };
  if (task === 'translate' && !LANGUAGE.test(language)) return { ok: false, status: 400, message: 'Choose a language code such as es or fr.' };
  const story = storyText(input);
  if (!story.title || !story.sections.some((section) => section.paragraph)) {
    return { ok: false, status: 400, message: 'Add a title and at least one paragraph first.' };
  }
  const model = options.model ?? DEFAULT_MODEL;
  const call = options.fetch ?? fetch;
  let response: Response;
  try {
    response = await call(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': options.apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt(task, story, language) }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: ASSIST_LIMITS.outputTokens, temperature: 0.4 },
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
    });
  } catch {
    return { ok: false, status: 504, message: 'Writing help did not answer in time. Try again.' };
  }
  if (!response.ok) return { ok: false, status: 502, message: 'Writing help is unavailable right now. Try again later.' };
  const body = record(await response.json().catch(() => null));
  const candidate = record(Array.isArray(body.candidates) ? body.candidates[0] : null);
  const parts = record(candidate.content).parts;
  const text = Array.isArray(parts) ? parts.filter((part) => record(part).thought !== true).map((part) => str(record(part).text, 40_000)).join('') : '';
  let reply: Record<string, unknown>;
  try {
    reply = record(JSON.parse(text));
  } catch {
    return { ok: false, status: 502, message: 'Writing help sent an answer the editor cannot use. Try again.' };
  }
  if (task === 'excerpt') {
    const excerpt = str(reply.excerpt, 400);
    return excerpt ? { ok: true, task, excerpt } : { ok: false, status: 502, message: 'Writing help sent an empty excerpt. Try again.' };
  }
  const translated = storyText(reply);
  if (!translated.title || translated.sections.length !== story.sections.length || translated.sections.some((s) => !s.paragraph)) {
    return { ok: false, status: 502, message: 'The translation came back incomplete. Try again.' };
  }
  return { ok: true, task, language, story: translated };
}

/** `POST /blog-posts/:id/assist` with `{ task, language? }`. Publishers only. */
export const journalAssistEndpoint: Endpoint = {
  path: '/:id/assist',
  method: 'post',
  handler: async (req) => {
    if (readRole(req.user) !== 'admin') return privateJson({ errors: [{ message: 'Only a publisher can use writing help.' }] }, 403);
    const id = req.routeParams?.id;
    const body = record(req.json ? await req.json().catch(() => null) : null);
    const task = body.task === 'excerpt' || body.task === 'translate' ? body.task : null;
    if (!task || (typeof id !== 'string' && typeof id !== 'number')) {
      return privateJson({ errors: [{ message: 'Choose excerpt or translate.' }] }, 400);
    }
    const story = await req.payload.findByID({ collection: 'blog-posts', id, draft: true, depth: 0, overrideAccess: true, req }).catch(() => null);
    if (!story) return privateJson({ errors: [{ message: 'Story not found.' }] }, 404);
    const result = await runJournalAssist(task, story, str(body.language, 40), {
      apiKey: process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY,
      model: process.env.JOURNAL_AI_MODEL || undefined,
    });
    return result.ok ? privateJson(result) : privateJson({ errors: [{ message: result.message }] }, result.status);
  },
};
