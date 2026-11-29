// `pnpm --filter @acme/payload seed:content`: loads the storefront seed into
// the database DATABASE_URL names, after its migrations have run. Uploads go
// to Bunny when it is configured; without it the 25 bundled photographs still
// draw in the app and on the web.
import { getPayload } from 'payload';
import config from '../payload.config.ts';
import { seedContent } from './content.ts';

const payload = await getPayload({ config });
try {
  await seedContent(payload, { catalogPhotos: true, products: process.argv.includes('--standalone') ? 'create' : 'attach', log: (line) => payload.logger.info(line) });
} finally {
  await payload.destroy();
}
