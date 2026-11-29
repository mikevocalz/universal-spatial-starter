// Ported from NYC-MON packages/payload/src/storage/bunnyMedia.ts: Bunny
// Storage's HTTP API for upload, replace and delete, and the CDN URL as the
// record's public `url`. The storage password only leaves this module in a
// server-to-server request.
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionAfterReadHook,
  CollectionBeforeDeleteHook,
  FileData,
  PayloadRequest,
  TypeWithID,
} from 'payload';
import { waitUntil } from '@vercel/functions';
import { readBunnyEnv } from '../env.ts';

type IncomingFile = {
  buffer: Buffer;
  filename: string;
  filesize: number;
  mimeType: string;
};

// The production refusal lives in src/env.ts (readServerEnv), which the
// Payload config calls before it builds; this module only reads the values.
const configured = readBunnyEnv(process.env) !== undefined;

// Falkenstein is Bunny's main region and has no subdomain: `de.storage.bunnycdn.com`
// does not resolve, so a zone set up there must use the bare host. Accept a pasted
// hostname too, since the Bunny dashboard shows the region as one.
export const storageHost = (region?: string) => {
  const code = (region ?? '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\.?storage\.bunnycdn\.com\/?$/, '');
  return code && !['default', 'de', 'falkenstein'].includes(code)
    ? `https://${code}.storage.bunnycdn.com`
    : 'https://storage.bunnycdn.com';
};

const objectURL = (filename: string) => {
  const base = process.env.BUNNY_CDN_URL!.replace(/\/$/, '');
  return `${base}/${filename
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;
};

const storageURL = (filename: string) => {
  const zone = process.env.BUNNY_STORAGE_ZONE!;
  const host = storageHost(process.env.BUNNY_STORAGE_REGION);
  return `${host}/${encodeURIComponent(zone)}/${filename
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;
};

const getKey = (filename: string) =>
  filename.replace(/^\/+/, '').replace(/\\/g, '/');

const getIncomingFiles = (
  data: Partial<FileData>,
  req: PayloadRequest,
): IncomingFile[] => {
  const file = req.file;
  const uploadSizes = req.payloadUploadSizes;
  if (!file || !data.filename || !data.mimeType) return [];

  const files: IncomingFile[] = [
    {
      buffer: file.data,
      filename: data.filename,
      filesize: file.size,
      mimeType: data.mimeType,
    },
  ];

  if (data.variants) {
    for (const [sizeName, resized] of Object.entries(data.variants)) {
      const buffer = uploadSizes?.[sizeName];
      if (buffer && resized?.mimeType && resized.filename) {
        files.push({
          buffer,
          filename: resized.filename,
          filesize: buffer.length,
          mimeType: resized.mimeType,
        });
      }
    }
  }

  return files;
};

/** Media keeps the zone root; every other upload collection gets its own folder so filenames never collide. */
const keyFor = (slug: string, filename: string) =>
  slug === 'media' ? getKey(filename) : `${slug}/${getKey(filename)}`;

const uploadFile = async (slug: string, file: IncomingFile) => {
  const filename = keyFor(slug, file.filename);
  const response = await fetch(storageURL(filename), {
    method: 'PUT',
    headers: {
      AccessKey: process.env.BUNNY_STORAGE_PASSWORD!,
      'Content-Type': file.mimeType || 'application/octet-stream',
    },
    body: new Uint8Array(file.buffer),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      `Bunny Storage upload failed (${response.status}): ${detail || response.statusText}`,
    );
  }

  return objectURL(filename);
};

const deleteFile = async (slug: string, filename: string) => {
  const response = await fetch(storageURL(keyFor(slug, filename)), {
    method: 'DELETE',
    headers: { AccessKey: process.env.BUNNY_STORAGE_PASSWORD! },
  });

  if (!response.ok && response.status !== 404) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      `Bunny Storage delete failed (${response.status}): ${detail || response.statusText}`,
    );
  }
};

/**
 * Raw object access for staged uploads (storage/stagedUpload.ts). Keys are
 * zone-relative and never pass through keyFor, so staging stays out of every
 * collection's folder. The AccessKey only ever leaves this module in a
 * server-to-server request.
 */
export const bunnyStorageConfigured = () => configured;

export const putStorageObject = async (key: string, body: Uint8Array) => {
  const response = await fetch(storageURL(getKey(key)), {
    method: 'PUT',
    headers: { AccessKey: process.env.BUNNY_STORAGE_PASSWORD!, 'Content-Type': 'application/octet-stream' },
    body: new Uint8Array(body),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Bunny Storage upload failed (${response.status}): ${detail || response.statusText}`);
  }
};

export const getStorageObject = async (key: string): Promise<Uint8Array> => {
  const response = await fetch(storageURL(getKey(key)), {
    headers: { AccessKey: process.env.BUNNY_STORAGE_PASSWORD! },
  });
  if (!response.ok) throw new Error(`Bunny Storage read failed (${response.status})`);
  return new Uint8Array(await response.arrayBuffer());
};

/** Deletes an object, or a whole folder when `key` ends in `/`. A missing key is not an error. */
export const deleteStorageObject = async (key: string) => {
  const response = await fetch(storageURL(getKey(key)), {
    method: 'DELETE',
    headers: { AccessKey: process.env.BUNNY_STORAGE_PASSWORD! },
  });
  if (!response.ok && response.status !== 404) throw new Error(`Bunny Storage delete failed (${response.status})`);
};

const filenamesFor = (doc: Partial<FileData>) => {
  const filenames: string[] = [];
  if (typeof doc.filename === 'string') filenames.push(doc.filename);

  if (doc.variants && typeof doc.variants === 'object') {
    for (const size of Object.values(doc.variants)) {
      if (size?.filename && typeof size.filename === 'string') {
        filenames.push(size.filename);
      }
    }
  }

  return filenames;
};

export const bunnyMediaAfterChange: CollectionAfterChangeHook<
  FileData & TypeWithID
> = async ({ collection, data, doc, operation, previousDoc, req }) => {
  if (req.context?.skipBunnyMedia || !configured) return doc;

  // A REST `select` narrows `doc` to the fields the caller asked for, which
  // can drop filename and mimeType; the incoming data still has them.
  const files = getIncomingFiles({ ...(data as Partial<FileData>), ...doc }, req);
  if (files.length === 0) return doc;

  const uploaded = await Promise.all(files.map((file) => uploadFile(collection.slug, file)));
  const mainURL = uploaded[0];

  req.context.skipBunnyMedia = true;
  req.file = undefined;
  req.payloadUploadSizes = undefined;

  try {
    await req.payload.update({
      collection: collection.slug as 'media',
      id: doc.id,
      data: { bunnyUrl: mainURL },
      depth: 0,
      // bunnyUrl is read-only to people (field access update: false); this write is the server's own.
      overrideAccess: true,
      req,
    });
  } finally {
    delete req.context.skipBunnyMedia;
  }

  if (previousDoc && operation === 'update') {
    const newFiles = new Set(filenamesFor(doc));
    const replaced = filenamesFor(previousDoc).filter((filename) => !newFiles.has(filename));
    if (replaced.length > 0) deleteAfterCommit(req, collection.slug, doc.id, replaced);
  }

  return withBunnyMediaURLs({ ...doc, bunnyUrl: mainURL });
};

/** Replaced-file deletes still waiting for their transaction to settle. */
const pendingDeletes = new Set<Promise<void>>();

/** Resolves once every replaced-file delete started so far has run or given up. Tests wait on it. */
export const settledBunnyDeletes = async (): Promise<void> => {
  await Promise.all([...pendingDeletes]);
};

const COMMIT_POLL_MS = [100, 250, 500, 1000, 2000, 4000];

/**
 * Deletes the files a replacement made obsolete, but only once the database
 * shows the replacement: the save runs inside a transaction, and deleting
 * first would leave a rolled-back document pointing at a file that is gone.
 * Each check reads the row outside the request's transaction; a file the
 * committed row still names is never deleted. If the row never changes (the
 * save rolled back) the old file stays, and a stale replacement upload is
 * left for the staging sweep (docs/evidence/W5/INVENTORY.md).
 */
function deleteAfterCommit(req: PayloadRequest, slug: string, id: number | string, filenames: string[]): void {
  const run = (async () => {
    for (const delay of COMMIT_POLL_MS) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      const committed = await req.payload
        .findByID({ collection: slug as 'media', id, depth: 0, overrideAccess: true, disableErrors: true })
        .catch(() => null);
      if (!committed) return;
      const live = new Set(filenamesFor(committed as unknown as Partial<FileData>));
      if (filenames.some((filename) => live.has(filename))) continue;
      await Promise.all(
        filenames.map((filename) => deleteFile(slug, filename).catch((error: unknown) => {
          req.payload.logger.warn({ err: error, filename }, 'Bunny Storage delete of a replaced file failed');
        })),
      );
      return;
    }
    req.payload.logger.warn({ slug, id, filenames }, 'Replaced files kept: the replacement never showed as committed');
  })();
  pendingDeletes.add(run);
  void run.finally(() => pendingDeletes.delete(run));
  // Keeps a Vercel Function alive until the delete runs; elsewhere a no-op.
  waitUntil(run);
}

/** req.context key holding the full documents a delete is about to remove. */
const PENDING_DELETES = 'bunnyMediaPendingDeletes';

/**
 * Reads the whole document before a delete, because a REST `select` can
 * narrow the `doc` afterDelete receives to fields without the filenames.
 */
export const bunnyMediaBeforeDelete: CollectionBeforeDeleteHook = async ({ collection, id, req }) => {
  if (!configured) return;
  const full = await req.payload.findByID({ collection: collection.slug as 'media', id, depth: 0, overrideAccess: true, req });
  const pending = (req.context[PENDING_DELETES] as Record<string, Partial<FileData>> | undefined) ?? {};
  pending[String(id)] = full as unknown as Partial<FileData>;
  req.context[PENDING_DELETES] = pending;
};

export const bunnyMediaAfterDelete: CollectionAfterDeleteHook<
  FileData & TypeWithID
> = async ({ collection, doc, id, req }) => {
  if (!configured) return;
  const pending = req.context[PENDING_DELETES] as Record<string, Partial<FileData>> | undefined;
  const full = pending?.[String(id)] ?? doc;
  if (pending) delete pending[String(id)];

  await Promise.all(filenamesFor(full).map((filename) => deleteFile(collection.slug, filename)));
};


type BunnyReadableMedia = FileData &
  TypeWithID & {
    bunnyUrl?: string | null;
    thumbnailURL?: string | null;
    url?: string | null;
  };

/**
 * Payload's built-in upload fields generate /api/media/file/:filename URLs.
 * With disableLocalStorage those routes have no bytes unless a real storage
 * adapter supplies a static handler. ATELIER serves Bunny media publicly, so
 * expose the CDN URL as the canonical Payload `url` on read.
 *
 * This is especially important for video/audio previews, which consume
 * `media.url` rather than `adminThumbnail`.
 */
/**
 * Resolve an image variant from the public URL already persisted on the
 * record. Unlike objectURL(), reading media must not require upload credentials
 * or BUNNY_CDN_URL: the persisted Bunny URL is authoritative.
 */
function projectedSizeURL(publicURL: string, sourceFilename: string | undefined, sizeFilename: string): string {
  const url = new URL(publicURL);
  const escaped = (name: string) => getKey(name).split('/').map(encodeURIComponent).join('/');
  const sourceKey = sourceFilename ? escaped(sourceFilename) : '';
  const dir = sourceKey && url.pathname.endsWith(`/${sourceKey}`)
    ? url.pathname.slice(0, -sourceKey.length)
    : url.pathname.slice(0, url.pathname.lastIndexOf('/') + 1);
  url.pathname = dir + escaped(sizeFilename);
  return url.href;
}

export const withBunnyMediaURLs = <T extends BunnyReadableMedia>(doc: T): T => {
  const publicURL = doc.bunnyUrl;
  if (typeof publicURL !== 'string' || publicURL.length === 0) return doc;

  const variants =
    doc.variants && typeof doc.variants === 'object'
      ? Object.fromEntries(
          Object.entries(doc.variants).map(([name, size]) => {
            if (
              size &&
              typeof size === 'object' &&
              'filename' in size &&
              typeof size.filename === 'string'
            ) {
              return [name, { ...size, url: projectedSizeURL(publicURL, doc.filename, size.filename) }];
            }
            return [name, size];
          }),
        )
      : doc.variants;

  return {
    ...doc,
    url: publicURL,
    ...(doc.mimeType?.startsWith('image/') ? { thumbnailURL: publicURL } : {}),
    ...(variants ? { variants } : {}),
  };
};

export const bunnyMediaAfterRead: CollectionAfterReadHook<BunnyReadableMedia> = ({
  doc,
}) => withBunnyMediaURLs(doc);
