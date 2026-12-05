import type { CollectionConfig, Endpoint, Payload, PayloadRequest } from 'payload';
import { commitTransaction, initTransaction, killTransaction } from 'payload';
import { isAdmin, nobody } from '../access/helpers.ts';
import { readUserId } from '../access/roles.ts';
import { deriveCommentPlacement, parseCommentDraft, type DiscussionParent } from './comment-policy.ts';
import { privateJson } from './editorial.ts';
import { journalReadSlug } from './public-query.ts';

const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const PAGE = 200;
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const idOf = (value: unknown) => {
  const id = typeof value === 'object' && value !== null ? record(value).id : value;
  return typeof id === 'number' || typeof id === 'string' ? String(id) : null;
};

/** Readers see a first name only, never email, role or account ids. */
export function publicCommentAuthor(user: unknown) {
  const first = typeof record(user).name === 'string' ? String(record(user).name).trim().split(/\s+/u)[0] ?? '' : '';
  const name = first.slice(0, 40) || 'Atelier reader';
  return { name, initials: name.slice(0, 1).toUpperCase() };
}

export type PublicComment = {
  id: string; parentId: string | null; depth: number; body: string; createdAt: string;
  author: { name: string; initials: string };
};

async function publishedPost(req: PayloadRequest, slug: string) {
  const result = await req.payload.find({
    collection: 'blog-posts', draft: false, overrideAccess: true, depth: 0, limit: 1, req,
    where: { and: [{ _status: { equals: 'published' } }, { slug: { equals: slug } },
      { publishedAt: { less_than_equal: new Date().toISOString() } }] },
  });
  return result.docs[0] ?? null;
}

/** Visible comments for a published story, oldest first, author projected. */
export async function listThread(payload: Payload, postId: number | string, req?: PayloadRequest): Promise<PublicComment[]> {
  const rows = await payload.find({
    collection: 'blog-comments', overrideAccess: true, depth: 1, limit: PAGE, ...(req ? { req } : {}), sort: ['createdAt', 'id'],
    where: { and: [{ post: { equals: postId } }, { hidden: { not_equals: true } }] },
    select: { parent: true, depth: true, body: true, createdAt: true, author: true },
    populate: { users: { name: true } },
  });
  const visible = new Set(rows.docs.map((row) => String(row.id)));
  return rows.docs.flatMap((row) => {
    const parentId = idOf(row.parent);
    // A reply under a hidden comment is hidden with it.
    if (parentId !== null && !visible.has(parentId)) return [];
    return [{ id: String(row.id), parentId, depth: Number(row.depth), body: String(row.body),
      createdAt: String(row.createdAt), author: publicCommentAuthor(row.author) }];
  });
}

const slugParam = (req: PayloadRequest) => {
  const slug = req.routeParams?.slug;
  return journalReadSlug(slug) ? slug : null;
};

/** `GET /blog-comments/thread/:slug`: public, published stories only. */
export const readThreadEndpoint: Endpoint = {
  path: '/thread/:slug',
  method: 'get',
  handler: async (req) => {
    const slug = slugParam(req);
    const post = slug ? await publishedPost(req, slug) : null;
    if (!post) return privateJson({ errors: [{ message: 'Story not found.' }] }, 404);
    return Response.json({ comments: await listThread(req.payload, post.id, req), locked: post.discussionLocked === true },
      { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=30' } });
  },
};

const REASONS: Record<string, [number, string]> = {
  'sign-in': [401, 'Sign in to join the discussion.'],
  unavailable: [404, 'Story not found.'],
  locked: [423, 'Comments are closed on this story.'],
  'invalid-parent': [400, 'That comment can no longer be replied to.'],
  'maximum-depth': [400, 'Replies go two levels deep. Reply to the comment above instead.'],
  'invalid-input': [400, 'Send text only.'],
  'too-long': [400, 'Keep comments under 2,000 characters.'],
  empty: [400, 'Write something before posting.'],
  'invalid-gif': [400, 'GIFs are not available yet. Post text only.'],
};
const refuse = (reason: string) => {
  const [status, message] = REASONS[reason] ?? [400, 'That comment could not be posted.'];
  return privateJson({ errors: [{ message }], reason }, status);
};

/** `POST /blog-comments/thread/:slug` with `{ text, parentId?, requestId }`. Signed-in readers only. */
export const postCommentEndpoint: Endpoint = {
  path: '/thread/:slug',
  method: 'post',
  handler: async (req) => {
    const userId = readUserId(req.user);
    if (userId === undefined) return refuse('sign-in');
    const slug = slugParam(req);
    const input = record(req.json ? await req.json().catch(() => null) : null);
    const { parentId, requestId, ...content } = input;
    if (typeof requestId !== 'string' || !REQUEST_ID.test(requestId)) return refuse('invalid-input');
    if (parentId !== undefined && parentId !== null && typeof parentId !== 'string' && typeof parentId !== 'number') return refuse('invalid-input');
    const draft = parseCommentDraft(content);
    if (!draft.ok) return refuse(draft.reason);
    // Klipy GIF lookup needs a provider key the project does not have yet.
    if (draft.draft.gifSlug !== null || !draft.draft.text) return refuse('invalid-gif');

    const owns = await initTransaction(req);
    try {
      const post = slug ? await publishedPost(req, slug) : null;
      // A retried submission returns the comment the first attempt created.
      const repeat = post ? await req.payload.find({ collection: 'blog-comments', overrideAccess: true, depth: 0, limit: 1, req,
        where: { and: [{ author: { equals: userId } }, { requestId: { equals: requestId } }, { post: { equals: post.id } }] } }) : null;
      if (repeat?.docs[0]) {
        if (owns) await commitTransaction(req);
        return privateJson({ id: String(repeat.docs[0].id), repeated: true });
      }
      const requestedParent = parentId === undefined || parentId === null ? null : String(parentId);
      const parentRow = requestedParent === null ? null
        : await req.payload.findByID({ collection: 'blog-comments', id: requestedParent, overrideAccess: true, depth: 0, req }).catch(() => null);
      const parent: DiscussionParent | null = parentRow ? {
        id: String(parentRow.id), postId: idOf(parentRow.post) ?? '', rootId: idOf(parentRow.root),
        depth: Number(parentRow.depth), visible: parentRow.hidden !== true, deleted: false,
      } : null;
      const placement = deriveCommentPlacement(true,
        post ? { id: String(post.id), published: true, locked: post.discussionLocked === true } : null,
        requestedParent, parent);
      if (!placement.ok) {
        if (owns) await killTransaction(req);
        return refuse(placement.reason);
      }
      // Placement compares ids as strings; the database wants the stored type.
      const rawId = (id: string | null) => (id === null ? null : typeof post!.id === 'number' ? Number(id) : id);
      const created = await req.payload.create({ collection: 'blog-comments', overrideAccess: true, depth: 0, req,
        data: { post: post!.id, author: userId, parent: rawId(placement.parentId), root: rawId(placement.rootId),
          depth: placement.depth, body: draft.draft.text, requestId, hidden: false } });
      if (placement.depth === 0) {
        await req.payload.update({ collection: 'blog-comments', id: created.id, overrideAccess: true, depth: 0, req, data: { root: created.id } });
      }
      if (owns) await commitTransaction(req);
      return privateJson({ id: String(created.id), repeated: false }, 201);
    } catch (error) {
      if (owns) await killTransaction(req);
      throw error;
    }
  },
};

// Article discussion storage. Raw REST/GraphQL access is closed to everyone
// but admins; readers and writers go through the two thread endpoints below,
// which take identity from the session and return a public projection only.
export const JournalComments: CollectionConfig = {
  slug: 'blog-comments',
  labels: { singular: 'Journal comment', plural: 'Journal comments' },
  admin: { group: 'Editorial', useAsTitle: 'body', defaultColumns: ['body', 'post', 'hidden', 'createdAt'] },
  access: { read: isAdmin, create: nobody, update: isAdmin, delete: nobody },
  fields: [
    { name: 'post', type: 'relationship', relationTo: 'blog-posts', required: true, index: true, admin: { readOnly: true } },
    { name: 'author', type: 'relationship', relationTo: 'users', required: true, index: true, admin: { readOnly: true } },
    { name: 'parent', type: 'relationship', relationTo: 'blog-comments', index: true, admin: { readOnly: true } },
    { name: 'root', type: 'relationship', relationTo: 'blog-comments', index: true, admin: { readOnly: true } },
    { name: 'depth', type: 'number', required: true, min: 0, max: 2, admin: { readOnly: true } },
    { name: 'body', type: 'textarea', required: true, maxLength: 2000, admin: { readOnly: true } },
    { name: 'requestId', type: 'text', required: true, maxLength: 64, index: true, admin: { readOnly: true } },
    // Moderators hide a comment; the text stays for the audit trail.
    { name: 'hidden', type: 'checkbox', defaultValue: false, index: true },
  ],
  endpoints: [readThreadEndpoint, postCommentEndpoint],
};

/** Visible comments for a published story by slug, for server rendering. */
export async function readJournalThread(payload: Payload, slug: string, now: Date) {
  if (!journalReadSlug(slug)) return null;
  const result = await payload.find({
    collection: 'blog-posts', draft: false, overrideAccess: true, depth: 0, limit: 1,
    where: { and: [{ _status: { equals: 'published' } }, { slug: { equals: slug } },
      { publishedAt: { less_than_equal: now.toISOString() } }] },
    select: { discussionLocked: true },
  });
  const post = result.docs[0];
  return post ? { comments: await listThread(payload, post.id), locked: post.discussionLocked === true } : null;
}
