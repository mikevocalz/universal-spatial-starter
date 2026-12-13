import { readModelCheckpoint, type ModelUploadCheckpoint } from './resumableModelUpload.ts';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type LockAdapter = (key: string, take: (acquired: boolean) => Promise<boolean>) => Promise<boolean>;
type Restored = { checkpoint?: ModelUploadCheckpoint; expired?: 'upload' | 'save' };

/** Persist checkpoints, not model bytes. Only use shared storage when its writes can be locked across tabs. */
export function createModelCheckpointStore(input: { scope: string; storage: StorageLike; tabStorage?: StorageLike; lock?: LockAdapter; now?: () => number }) {
  const { scope, storage, tabStorage, lock, now = Date.now } = input;

  function read(migrate = false): Restored {
    const saved = storage.getItem(scope);
    const inTab = saved === null && tabStorage !== undefined;
    const raw = inTab ? tabStorage.getItem(scope) : saved;
    if (migrate && saved !== null) tabStorage?.removeItem(scope);
    const checkpoint = readModelCheckpoint(raw);
    if (raw === null) return {};
    const expired = checkpoint !== undefined && checkpoint.expires <= now();
    if (!checkpoint || (expired && !checkpoint.finishing)) {
      // Passive reads never remove data another tab may be updating.
      if (migrate) (inTab ? tabStorage : storage).removeItem(scope);
      return checkpoint ? { expired: 'upload' } : {};
    }
    if (inTab && migrate) {
      storage.setItem(scope, raw);
      tabStorage.removeItem(scope);
    }
    return { checkpoint, ...(expired ? { expired: 'save' } : {}) };
  }

  return {
    durable: Boolean(lock),
    read,
    write(value?: ModelUploadCheckpoint) {
      if (value) storage.setItem(scope, JSON.stringify(value));
      else storage.removeItem(scope);
    },
    async exclusively(work: (restored: Restored) => Promise<void>) {
      const run = async (acquired: boolean) => {
        if (!acquired) return false;
        await work(read(true));
        return true;
      };
      return lock ? lock(scope, run) : run(true);
    },
  };
}

export function browserModelCheckpointStore(scope: string) {
  const locks = navigator.locks;
  return locks
    ? createModelCheckpointStore({
      scope, storage: localStorage, tabStorage: sessionStorage,
      lock: (key, take) => locks.request(key, { mode: 'exclusive', ifAvailable: true }, held => take(held !== null)),
    })
    : createModelCheckpointStore({ scope, storage: sessionStorage });
}
