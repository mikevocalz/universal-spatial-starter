import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { isStarterCatalogPhoto } from '@acme/app/storefront/starter-catalog-photos';

export async function GET(_: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  if (!isStarterCatalogPhoto(filename)) return new Response(null, { status: 404 });
  // Next runs from apps/web; the monorepo-root fallback also serves local tools.
  const candidates = [resolve('../../packages/assets/seed/media/products'), resolve('packages/assets/seed/media/products')];
  for (const dir of candidates) {
    try {
      const bytes = await readFile(join(dir, filename));
      return new Response(new Uint8Array(bytes), {
        headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
      });
    } catch (error) {
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error;
    }
  }
  return new Response(null, { status: 404 });
}
