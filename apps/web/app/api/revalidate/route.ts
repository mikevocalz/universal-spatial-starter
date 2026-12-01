import { revalidateTag } from 'next/cache';
import { parseTags, secretMatches } from '../../../lib/revalidate.ts';

// POST /api/revalidate { tags }: Medusa and Payload tell the storefront a
// product, a collection or a published page changed (Prompt 3, M5 "Cache";
// pages since the redesign, docs/evidence/REDESIGN/DECISIONS-platform.md P2). `revalidateTag(tag, 'max')` marks
// the cached page stale and rebuilds it on the next visit, so a call that
// lands before Payload's transaction commits still ends with fresh content
// (next/dist/docs/01-app/03-api-reference/04-functions/revalidateTag.md).
const MAX_BODY_BYTES = 4096;

export async function POST(request: Request): Promise<Response> {
  if (!secretMatches(request.headers.get('x-revalidate-secret'), process.env.REVALIDATE_SECRET)) {
    return Response.json({ message: 'Not allowed.' }, { status: 401 });
  }
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return Response.json({ message: 'Body too large.' }, { status: 413 });
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return Response.json({ message: 'Body too large.' }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ message: 'The body must be JSON.' }, { status: 400 });
  }
  const tags = parseTags(body);
  if (!tags) return Response.json({ message: 'Send { "tags": [...] } with product:<handle>, products, page:<slug>, collection:<handle> or collections.' }, { status: 400 });
  for (const tag of tags) revalidateTag(tag, 'max');
  return Response.json({ revalidated: tags });
}
