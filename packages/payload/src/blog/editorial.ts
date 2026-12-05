import { createHash } from 'node:crypto';
import type { CollectionBeforeChangeHook, Endpoint, PayloadRequest } from 'payload';
import { APIError } from 'payload';
import { readRole } from '../access/roles.ts';

const PRIVATE = { 'Cache-Control': 'private, no-store' } as const;
export const privateJson = (body: unknown, status = 200) => Response.json(body, { status, headers: PRIVATE });

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const relationId = (value: unknown) => {
  const id = typeof value === 'object' && value !== null ? record(value).id : value;
  return typeof id === 'number' || typeof id === 'string' ? String(id) : '';
};

/**
 * A hash of the fields a reader sees. Approval stores this value, so any edit
 * to copy, authors, language or address after approval blocks publishing
 * until someone approves the new revision.
 */
export function journalFingerprint(input: unknown): string {
  const doc = record(input);
  const sections = (Array.isArray(doc.sections) ? doc.sections : []).map((section) => {
    const { heading, paragraph } = record(section);
    return [heading ?? '', paragraph ?? ''];
  });
  const authors = (Array.isArray(doc.authors) ? doc.authors : []).map(relationId);
  const visible = [doc.slug, doc.title, doc.deck ?? '', doc.excerpt ?? '', doc.language, authors, sections];
  return createHash('sha256').update(JSON.stringify(visible)).digest('hex');
}

const APPROVAL = 'journalApproval';

async function latestRevision(req: PayloadRequest, id: number | string) {
  return req.payload.findByID({ collection: 'blog-posts', id, draft: true, depth: 0, overrideAccess: true, req });
}

/**
 * Server-owned publication clocks and the approval gate. Clients never set
 * `publishedAt`, `contentModifiedAt` or `approvedFingerprint`; publishing
 * succeeds only when the published content matches the approved revision.
 */
export const journalPublishGate: CollectionBeforeChangeHook = async ({ data, originalDoc, req, operation }) => {
  const latest = operation === 'update' && originalDoc?.id !== undefined
    ? await latestRevision(req, originalDoc.id)
    : undefined;
  const published = operation === 'update' && originalDoc?.id !== undefined
    ? await req.payload.findByID({ collection: 'blog-posts', id: originalDoc.id, draft: false, depth: 0, overrideAccess: true, req })
    : undefined;
  const firstPublishedAt = published?._status === 'published' ? published.publishedAt : undefined;
  const approvedFingerprint = req.context[APPROVAL] === true ? data.approvedFingerprint : latest?.approvedFingerprint ?? null;
  const next = {
    ...data,
    approvedFingerprint,
    publishedAt: firstPublishedAt ?? null,
    contentModifiedAt: published?._status === 'published' ? published.contentModifiedAt ?? null : null,
  };
  if (data._status !== 'published') return next;
  if (readRole(req.user) !== 'admin') throw new APIError('Only a publisher can publish Journal stories.', 403);
  if (!approvedFingerprint || journalFingerprint({ ...latest, ...data }) !== approvedFingerprint) {
    throw new APIError('Approve this revision before publishing it.', 409);
  }
  const now = new Date().toISOString();
  return { ...next, publishedAt: firstPublishedAt ?? now, contentModifiedAt: firstPublishedAt ? now : null };
};

/** `POST /blog-posts/:id/approve`: approves the latest saved revision. */
export const approveJournalRevision: Endpoint = {
  path: '/:id/approve',
  method: 'post',
  handler: async (req) => {
    if (readRole(req.user) !== 'admin') return privateJson({ errors: [{ message: 'Only a publisher can approve stories.' }] }, 403);
    const id = req.routeParams?.id;
    if (typeof id !== 'string' && typeof id !== 'number') return privateJson({ errors: [{ message: 'Story not found.' }] }, 404);
    const latest = await latestRevision(req, id).catch(() => null);
    if (!latest) return privateJson({ errors: [{ message: 'Story not found.' }] }, 404);
    const approvedFingerprint = journalFingerprint(latest);
    req.context[APPROVAL] = true;
    try {
      await req.payload.update({ collection: 'blog-posts', id, draft: true, overrideAccess: true, req,
        data: { approvedFingerprint, _status: 'draft' } });
    } finally {
      req.context[APPROVAL] = false;
    }
    return privateJson({ approved: true, fingerprint: approvedFingerprint });
  },
};
