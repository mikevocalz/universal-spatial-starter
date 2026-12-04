// The scrubber wired as Sentry hooks, shared by every runtime. Each hook
// fails closed: if scrubbing throws, the event or breadcrumb is dropped and
// a span loses its attributes, so nothing unscrubbed is sent. (The SDK
// itself would send a span unmodified when beforeSendSpan throws.)
import type { AppEnv } from '../app-env.ts';
import type { RuntimeInfo } from '../runtime.types.ts';
import {
  scrubBreadcrumb,
  scrubEvent,
  scrubStreamedSpan,
  type ScrubbableAttachment,
  type ScrubbableBreadcrumb,
  type ScrubbableEvent,
} from '../scrub.ts';

export function beforeSend<E extends ScrubbableEvent>(event: E, hint?: { attachments?: ScrubbableAttachment[] }): E | null {
  try {
    return scrubEvent(event, hint);
  } catch {
    return null;
  }
}

export function beforeSendTransaction<E extends ScrubbableEvent>(event: E): E | null {
  try {
    return scrubEvent(event);
  } catch {
    return null;
  }
}

export function beforeBreadcrumb<B extends ScrubbableBreadcrumb>(breadcrumb: B): B | null {
  try {
    return scrubBreadcrumb(breadcrumb);
  } catch {
    return null;
  }
}

export function beforeSendSpan<S extends { name: string; attributes?: Record<string, unknown> }>(span: S): S {
  try {
    return scrubStreamedSpan(span);
  } catch {
    // Keep the span's ids and timings, drop everything descriptive.
    const safe: Partial<S> = {};
    for (const key of Object.keys(span) as (keyof S)[]) {
      if (key === 'name' || key === 'attributes') continue;
      try {
        safe[key] = span[key];
      } catch {
        // unreadable field: leave it out
      }
    }
    // Partial only because an unreadable field is left out; the hook's
    // signature still has to hand the span type back to the SDK.
    return { ...safe, name: 'span', attributes: {} } as S;
  }
}

/** environment, release, dist and the build tags every runtime sends. */
export function runtimeOptions(runtime: RuntimeInfo): {
  environment: AppEnv;
  release: string;
  dist: string | undefined;
  initialScope: { tags: Record<string, string> };
} {
  return {
    environment: runtime.appEnv,
    release: runtime.release,
    dist: runtime.build ?? undefined,
    initialScope: {
      tags: {
        'app.version': runtime.version,
        'app.build': runtime.build ?? 'none',
        'app.platform': runtime.platform,
      },
    },
  };
}

/**
 * dataCollection for the Next.js SDK (11.x replaced sendDefaultPii with it).
 * Off for everything that can carry personal or payment data; the scrubber
 * still runs on what is left.
 */
export function webDataCollection() {
  return {
    userInfo: false,
    cookies: false,
    httpHeaders: {
      request: { allow: ['accept', 'accept-language', 'content-type', 'content-length', 'user-agent', 'x-request-id', 'x-vercel-id'] },
      response: { allow: ['content-type', 'content-length', 'cache-control', 'x-vercel-cache'] },
    },
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
  };
}
