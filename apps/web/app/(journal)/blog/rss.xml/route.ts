import { journalOrigin, journalRss } from '@acme/payload/journal/seo';
import { journalIndex, journalReadEnabled } from '../../../../lib/journal';

// RSS 2.0 of published stories. Off with the rest of the Journal, and off
// until ATELIER_SITE_ORIGIN names the canonical https origin for its links.
export async function GET() {
  const origin = journalOrigin(process.env.ATELIER_SITE_ORIGIN);
  if (!journalReadEnabled() || !origin) return new Response('Not found', { status: 404 });
  return new Response(journalRss(await journalIndex(), origin), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=300' },
  });
}
