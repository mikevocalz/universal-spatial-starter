// A local fixture for the starter preview. It uses existing commerce products
// and photography, never overwrites an existing room, and refuses remote DBs.
import { getPayload } from 'payload';
import config from '../payload.config.ts';
import { readDeploymentBusiness } from '../business/deployment.ts';
import { readServerEnv } from '../env.ts';

const serverEnv = readServerEnv(process.env);
const database = new URL(serverEnv.databaseUrl ?? 'postgresql://invalid');
if (serverEnv.isProduction ||!['localhost', '127.0.0.1', '[::1]'].includes(database.hostname)) {
  throw new Error('The showroom demo is for a local development database only.');
}

if (!readDeploymentBusiness(process.env).modules.includes('showroom')) {
  throw new Error('This business has the showroom module off; the demo room would be unreachable.');
}

const payload = await getPayload({ config });
try {
  const find = async (collection: string, field: string, value: string, draft = false) => {
    const result = await payload.find({
      collection: collection as never, where: { [field]: { equals: value } }, depth: 0, limit: 1, draft, overrideAccess: true,
    });
    return result.docs[0];
  };
  const slug = 'soft-forms-living-room';
  if (await find('showroom-rooms', 'slug', slug, true)) {
    payload.logger.info('Local showroom demo already exists; no changes made.');
  } else {
    const photo = await find('media', 'starterAsset', 'products/arc-sofa-lifestyle');
    const roomProducts = await Promise.all(['arc-sofa', 'solace-swivel-chair', 'form-lounge-chair'].map((handle) => find('products', 'handle', handle)));
    if (!photo || roomProducts.some((doc) => !doc || doc._status !== 'published')) {
      throw new Error('Seed the catalog and published content before creating the showroom demo.');
    }
    await payload.create({
      collection: 'showroom-rooms' as never,
      draft: false,
      overrideAccess: true,
      data: {
        slug, _status: 'published', title: 'Soft Forms Living Room',
        summary: 'A low-profile seating room defined by ivory bouclé, walnut and late-afternoon light.',
        hero: photo.id,
        pieces: roomProducts.map((doc) => doc!.id),
        tour: [{ image: photo.id, heading: 'The low line', body: 'The Arc Modular Sofa sits low against the limewash walls. The uninterrupted seat keeps the room open.' }],
      } as never,
    });
    payload.logger.info('Local showroom demo created.');
  }
} finally {
  await payload.destroy();
}
