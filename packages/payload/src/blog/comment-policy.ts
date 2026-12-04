/** Discussion input and placement rules shared by the authorized write path.
 * Authentication, provider lookup and parent/post reads happen on the server.
 */
export const MAX_COMMENT_DEPTH = 2;
export const MAX_COMMENT_TEXT = 2000;
const GIF_SLUG = /^[A-Za-z0-9_-]{1,200}$/;

export type CommentDraft = { text: string; gifSlug: string | null };
export type DraftResult =
  | { ok: true; draft: CommentDraft }
  | { ok: false; reason: 'invalid-input' | 'too-long' | 'invalid-gif' | 'empty' };

/** Accepts only content fields. Author, moderation and tree fields are server-owned. */
export function parseCommentDraft(value: unknown): DraftResult {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, reason: 'invalid-input' };
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some(key => key !== 'text' && key !== 'gifSlug')) return { ok: false, reason: 'invalid-input' };
  if (input.text !== undefined && typeof input.text !== 'string') return { ok: false, reason: 'invalid-input' };
  const text = typeof input.text === 'string' ? input.text.trim() : '';
  if (text.length > MAX_COMMENT_TEXT) return { ok: false, reason: 'too-long' };
  const gifSlug = input.gifSlug ?? null;
  // This is a syntax guard, not evidence that the item exists or is safe.
  // The write path must resolve the ID through Klipy and validate its metadata.
  if (gifSlug !== null && (typeof gifSlug !== 'string' || !GIF_SLUG.test(gifSlug))) return { ok: false, reason: 'invalid-gif' };
  if (!text && gifSlug === null) return { ok: false, reason: 'empty' };
  return { ok: true, draft: { text, gifSlug } };
}

export interface DiscussionPost {
  id: string;
  published: boolean;
  locked: boolean;
}

/** Parent loaded from the database, scoped to the authenticated request's site. */
export interface DiscussionParent {
  id: string;
  postId: string;
  rootId: string | null;
  depth: number;
  visible: boolean;
  deleted: boolean;
}

export type Placement =
  | { ok: true; parentId: string | null; rootId: string | null; depth: 0 | 1 | 2 }
  | { ok: false; reason: 'sign-in' | 'unavailable' | 'locked' | 'invalid-parent' | 'maximum-depth' };

/** Called under the transaction that locks/validates the post and parent.
 * A root gets its own ID assigned as thread root by the persistence layer.
 */
export function deriveCommentPlacement(
  authenticated: boolean,
  post: DiscussionPost | null,
  requestedParentId: string | null,
  parent: DiscussionParent | null,
): Placement {
  if (!authenticated) return { ok: false, reason: 'sign-in' };
  if (!post || !post.published) return { ok: false, reason: 'unavailable' };
  if (post.locked) return { ok: false, reason: 'locked' };
  if (requestedParentId === null) {
    if (parent !== null) return { ok: false, reason: 'invalid-parent' };
    return { ok: true, parentId: null, rootId: null, depth: 0 };
  }
  if (!parent || !parent.id || parent.id !== requestedParentId || parent.postId !== post.id ||
      !parent.visible || parent.deleted || !Number.isInteger(parent.depth) ||
      parent.depth < 0 || parent.depth > MAX_COMMENT_DEPTH) {
    return { ok: false, reason: 'invalid-parent' };
  }
  if (parent.depth === MAX_COMMENT_DEPTH) return { ok: false, reason: 'maximum-depth' };
  if (parent.depth === 0) {
    if (parent.rootId !== null && parent.rootId !== parent.id) return { ok: false, reason: 'invalid-parent' };
    return { ok: true, parentId: parent.id, rootId: parent.id, depth: 1 };
  }
  if (!parent.rootId || parent.rootId === parent.id) return { ok: false, reason: 'invalid-parent' };
  return { ok: true, parentId: parent.id, rootId: parent.rootId, depth: 2 };
}
