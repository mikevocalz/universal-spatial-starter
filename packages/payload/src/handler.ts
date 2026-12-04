// The request handler a host mounts at `/payload-api/*` (apps/web
// app/payload-api/[...slug]/route.ts and apps/admin-vite
// src/routes/_payload/payload-api.$.ts, docs/AUTH-CONTRACT.md).
// Lives here, not in the app, so `payload` and the config resolve from this
// package's dependencies and every host shares one implementation.
//
// `handleEndpoints` without a `path` reads the request pathname and matches it
// against `config.routes.api` ('/payload-api'), so the prefix stays a property
// of the config. Better Auth arrives through the same call: the
// payload-better-auth plugin mounts its handler as Payload endpoints. The
// adapter's `handleAPIRoute` is not used because it re-adds a hard-coded
// `/api` prefix.

const PRIVATE_HEADERS: Readonly<Record<string, string>> = {
  // A 200 GET with no Cache-Control is heuristically cacheable, and a cached
  // `users/me` or `auth/get-session` is somebody else's session.
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow',
};

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Refuses a cross-site write to Payload's own REST routes. Better Auth's
 * routes under `authPath` check origins themselves; Payload's CSRF list only
 * guards its own token cookie, which ATELIER never issues, so writes that
 * ride the Better Auth cookie (`POST /wishlists/toggle`, `PATCH /users/:id`)
 * would otherwise rely on `SameSite=Lax` alone. A request with no Origin passes
 * only when it carries a bearer token (the native app) or is not marked
 * cross-site by the browser.
 */
export function crossSiteWrite(request: Request, options: { allowedOrigins: readonly string[]; authPath: string }): boolean {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return false;
  if (new URL(request.url).pathname.startsWith(`${options.authPath}/`)) return false;
  const origin = request.headers.get('origin');
  if (origin !== null) return !options.allowedOrigins.includes(origin);
  if (/^Bearer\s/i.test(request.headers.get('authorization') ?? '')) return false;
  return request.headers.get('sec-fetch-site') === 'cross-site';
}

function privateJson(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: PRIVATE_HEADERS });
}

/**
 * Answers one `/payload-api/*` request. The config is imported on the first
 * call, so a host's build never evaluates it and needs no database or Bunny
 * settings; a production server missing them fails its first request
 * (src/env.ts).
 */
export async function handlePayloadRequest(request: Request): Promise<Response> {
  try {
    const pathname = new URL(request.url).pathname;
    // Signed provider webhooks and bearer-authenticated internal scheduler calls
    // must see the untouched Request before Payload's CSRF/body middleware.
    if (pathname === '/payload-api/square/webhook' || pathname === '/payload-api/square/refresh-due' ||
      pathname === '/payload-api/square/health' || pathname === '/payload-api/square/access-token' ||
      pathname === '/payload-api/square/device-token') {
      const { handleSquareHostRequest } = await import('./square-host/host.ts');
      return await handleSquareHostRequest(request);
    }
    const [{ handleEndpoints }, { default: config }, { AUTH_BASE_PATH, NATIVE_APP_ORIGIN, PAYLOAD_API_ROUTE, PAYLOAD_ORIGINS }] = await Promise.all([
      import('payload'),
      import('./payload.config.ts'),
      import('./auth/options.ts'),
    ]);
    const allowedOrigins = [...PAYLOAD_ORIGINS, NATIVE_APP_ORIGIN];
    if (crossSiteWrite(request, { allowedOrigins, authPath: `${PAYLOAD_API_ROUTE}${AUTH_BASE_PATH}` })) {
      return privateJson({ errors: [{ message: 'Cross-site request refused.' }] }, 403);
    }
    const response = await handleEndpoints({ config, request });
    // Rebuilt, not mutated: a fetch Response can carry immutable headers.
    // Payload's own headers (Set-Cookie, Access-Control-*) are copied first.
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(PRIVATE_HEADERS)) headers.set(name, value);
    if (pathname.startsWith('/payload-api/auth/square/')) headers.set('Referrer-Policy', 'no-referrer');
    return new Response(response.body, { headers, status: response.status, statusText: response.statusText });
  } catch (error) {
    // Config, env or adapter failures still answer privately, never cached.
    console.error('[payload-api] request failed', error);
    return privateJson({ errors: [{ message: 'Something went wrong.' }] }, 500);
  }
}
