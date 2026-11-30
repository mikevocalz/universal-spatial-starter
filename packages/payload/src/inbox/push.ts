// Background delivery for the Inbox (docs/adr/0006-messaging-transport.md,
// decision 3): the app registers its Expo push token, the server sends with
// expo-server-sdk. Tokens Expo reports as DeviceNotRegistered are removed.
// EXPO_ACCESS_TOKEN is only needed when the Expo project enforces push
// security; it is read from the server environment and never logged.
import { Expo, type ExpoPushMessage } from 'expo-server-sdk';
import type { Endpoint, Payload } from 'payload';
import { readUserId } from '../access/roles.ts';
import { clean } from '../env.ts';
import { fail, inTransaction, json, lockKey, readBody } from './http.ts';
import { MAX_PUSH_TOKENS_PER_USER } from './limits.ts';

let client: Expo | undefined;
function expo(): Expo {
  client ??= new Expo({ accessToken: clean(process.env.EXPO_ACCESS_TOKEN) });
  return client;
}

/** A push's visible text. Callers keep it generic (endpoints.ts, pushToOtherSide). */
export interface PushContent {
  title: string;
  body: string;
  data: Record<string, string>;
}

/**
 * Sends `content` to every device `userId` registered. Never throws: a push
 * is best effort, and the message is already stored. Takes `payload`, not a
 * request: it runs after the response, when the request's transaction has
 * ended.
 */
export async function pushToUser(payload: Payload, userId: number | string, content: PushContent): Promise<void> {
  try {
    const found = await payload.find({ collection: 'push-tokens', where: { user: { equals: userId } }, limit: MAX_PUSH_TOKENS_PER_USER, depth: 0, overrideAccess: true });
    const rows = found.docs.filter((row) => Expo.isExpoPushToken(row.token));
    if (rows.length === 0) return;
    const messages: ExpoPushMessage[] = rows.map((row) => ({ to: row.token, title: content.title, body: content.body, data: content.data, sound: 'default', channelId: 'inbox' }));
    const stale: (number | string)[] = [];
    for (const chunk of expo().chunkPushNotifications(messages)) {
      const tickets = await expo().sendPushNotificationsAsync(chunk);
      tickets.forEach((ticket, index) => {
        if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
          const row = rows.find((candidate) => candidate.token === chunk[index]?.to);
          if (row) stale.push(row.id);
        }
      });
    }
    if (stale.length > 0) await payload.delete({ collection: 'push-tokens', where: { id: { in: stale } }, overrideAccess: true });
  } catch (error) {
    payload.logger.warn({ err: error }, `inbox: push to user ${String(userId)} failed`);
  }
}

/**
 * `POST /push-tokens/register` `{ token, platform }`: stores the device's
 * Expo token for the signed-in user. A token already held by another account
 * moves to this one; a device has one owner, the last to sign in on it.
 */
const registerEndpoint: Endpoint = {
  path: '/register',
  method: 'post',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const token = typeof parsed.value.token === 'string' ? parsed.value.token.trim() : '';
    const platform = parsed.value.platform === 'ios' || parsed.value.platform === 'android' ? parsed.value.platform : undefined;
    if (!Expo.isExpoPushToken(token) || token.length > 256) return fail(400, 'That is not an Expo push token.');
    if (platform === undefined) return fail(400, 'Platform is ios or android.');
    await inTransaction(req, async () => {
      await lockKey(req, `push:${token}`);
      const existing = await req.payload.find({ collection: 'push-tokens', where: { token: { equals: token } }, limit: 1, depth: 0, overrideAccess: true, req });
      const row = existing.docs[0];
      if (row) await req.payload.update({ collection: 'push-tokens', id: row.id, data: { user: me as number, platform }, depth: 0, overrideAccess: true, req });
      else await req.payload.create({ collection: 'push-tokens', data: { user: me as number, token, platform }, depth: 0, overrideAccess: true, req });
      // Keeps the newest devices only.
      const mine = await req.payload.find({ collection: 'push-tokens', where: { user: { equals: me } }, sort: '-updatedAt', limit: 100, depth: 0, overrideAccess: true, req });
      const extra = mine.docs.slice(MAX_PUSH_TOKENS_PER_USER).map((doc) => doc.id);
      if (extra.length > 0) await req.payload.delete({ collection: 'push-tokens', where: { id: { in: extra } }, overrideAccess: true, req });
    });
    return json({ ok: true });
  },
};

/** `POST /push-tokens/unregister` `{ token }`: signing out stops pushes to this device. */
const unregisterEndpoint: Endpoint = {
  path: '/unregister',
  method: 'post',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const token = typeof parsed.value.token === 'string' ? parsed.value.token.trim() : '';
    await req.payload.delete({ collection: 'push-tokens', where: { and: [{ token: { equals: token } }, { user: { equals: me } }] }, overrideAccess: true, req });
    return json({ ok: true });
  },
};

export const pushTokenEndpoints: Endpoint[] = [registerEndpoint, unregisterEndpoint];
