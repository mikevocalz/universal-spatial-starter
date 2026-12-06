import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { isImageKey } from '@acme/assets/images/keys';

export async function GET(_: Request, { params }: { params: Promise<{ material: string }> }) {
  const { material } = await params;
  if (!isImageKey(`swatches/${material}`)) return new Response(null, { status: 404 });
  const bytes = await readFile(resolve('../../packages/assets/seed/media/swatches', material + '.jpg'));
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' } });
}
