// One-off local recovery: recreate the Medusa sync service account after a
// database rebuild, printing the generated API key once so it can go back
// into apps/medusa/.env (PAYLOAD_API_KEY). Uses the local API with access
// overridden, the same path the content seed uses.
import { getPayload } from 'payload';

const { default: config } = await import('../payload.config.ts');
const payload = await getPayload({ config });
try {
  const existing = await payload.find({ collection: 'service-accounts', limit: 1, overrideAccess: true });
  if (existing.docs.length > 0) {
    console.log('service account already exists; deleting to rotate the key');
    await payload.delete({ collection: 'service-accounts', id: existing.docs[0].id, overrideAccess: true });
  }
  const doc = await payload.create({
    collection: 'service-accounts',
    data: { name: 'medusa-sync', enableAPIKey: true, apiKey: process.env.NEW_SYNC_KEY } as never,
    overrideAccess: true,
  });
  const key = (doc as { apiKey?: string }).apiKey;
  console.log(`created service account ${doc.id}`);
  console.log(`PAYLOAD_API_KEY=${key}`);
} finally {
  process.exit(0);
}
