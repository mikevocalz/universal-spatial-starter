/** A trailing text update. Clearing or leaving the field cancels pending work. */
export function createSearchDebounce() {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  function cancel() {
    if (timeout !== undefined) clearTimeout(timeout);
    timeout = undefined;
  }

  return {
    cancel,
    schedule(deliver: () => void, wait: number) {
      cancel();
      timeout = setTimeout(() => {
        timeout = undefined;
        deliver();
      }, wait);
    },
  };
}
