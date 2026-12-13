import { createGeminiConciergeText } from './concierge-gemini-text.ts';
import { conciergeTextAudience } from './concierge-text-audience.ts';

type Environment = Readonly<Record<string, string | undefined>>;

export type AvatarWorker = { url: URL; secret: string };

export function conciergeTextConfiguration(env: Environment) {
  const dailyLimit = Number(env.ATELIER_CONCIERGE_TEXT_DAILY_LIMIT);
  const customerIds = conciergeTextAudience(env);
  if (!env.ATELIER_GEMINI_API_KEY || !env.ATELIER_GEMINI_TEXT_MODEL || customerIds === undefined ||
      !Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 1000) return undefined;
  try {
    const generate = createGeminiConciergeText({ apiKey: env.ATELIER_GEMINI_API_KEY, model: env.ATELIER_GEMINI_TEXT_MODEL });
    return { customerIds, dailyLimit, generate };
  } catch {
    return undefined;
  }
}

export function conciergeAvatarConfiguration(env: Environment, requireHttps = false): AvatarWorker | undefined {
  const secret = env.ATELIER_AVATAR_WORKER_SECRET;
  if (!secret || secret.length < 32 || !env.ATELIER_AVATAR_WORKER_URL) return undefined;
  try {
    const url = new URL('/sessions', env.ATELIER_AVATAR_WORKER_URL);
    if (requireHttps && (url.protocol !== 'https:' || url.username || url.password)) return undefined;
    return url.protocol === 'https:' || url.protocol === 'http:' ? { url, secret } : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A deploy with only one mode configured must not make either demo route available.
 * The paired switch is intentionally not recognized by previous deployments.
 * This validates configuration without checking credentials or opening a call.
 */
export function conciergeDemoConfiguration(env: Environment) {
  if (env.ATELIER_DEMO_STORE !== 'true' || env.ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED !== 'true') return undefined;
  const text = conciergeTextConfiguration(env);
  if (!text?.customerIds) return undefined;
  const avatar = conciergeAvatarConfiguration(env, true);
  return avatar ? { text: { ...text, customerIds: text.customerIds }, avatar } : undefined;
}
