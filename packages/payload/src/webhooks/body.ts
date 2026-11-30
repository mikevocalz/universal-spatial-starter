// Reads a request body as JSON with a byte limit, before parsing, for the
// webhook endpoints (the same approach as src/bags/endpoints.ts).
import type { PayloadRequest } from 'payload';

export type JsonBody = { readonly kind: 'json'; readonly value: unknown; readonly text: string } | { readonly kind: 'too-large' } | { readonly kind: 'not-json' };

export async function readJsonBody(req: Pick<PayloadRequest, 'headers' | 'body'>, maxBytes: number): Promise<JsonBody> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > maxBytes) return { kind: 'too-large' };
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  const reader = (req.body as ReadableStream<Uint8Array> | null | undefined)?.getReader();
  if (reader !== undefined) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return { kind: 'too-large' };
      }
      chunks.push(value);
    }
  }
  const text = new TextDecoder().decode(Buffer.concat(chunks));
  try {
    return { kind: 'json', value: JSON.parse(text) as unknown, text };
  } catch {
    return { kind: 'not-json' };
  }
}
