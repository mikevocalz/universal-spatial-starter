/** Load once for concurrent consumers. A failed chunk can be retried later. */
export function deferredDriver<T>(load: () => Promise<T>) {
  let value: T | undefined;
  let pending: Promise<T | undefined> | undefined;
  return {
    current: () => value,
    load: () => {
      pending ??= load().then(
        (driver) => (value = driver),
        () => {
          pending = undefined;
          return undefined;
        },
      );
      return pending;
    },
  };
}

/** A mounted controller waits at most once. Unmount/replacement invalidates its wait. */
export class DriverWait {
  private ticket: object | undefined;

  run<T>(load: () => Promise<T | undefined>, ready: () => void) {
    if (this.ticket) return;
    const ticket = {};
    this.ticket = ticket;
    void load().then((driver) => {
      if (this.ticket !== ticket) return;
      this.ticket = undefined;
      if (driver !== undefined) ready();
    });
  }

  cancel() {
    this.ticket = undefined;
  }
}
