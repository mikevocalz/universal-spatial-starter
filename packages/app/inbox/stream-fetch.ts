/** The fetch the Inbox stream reads with on web: the browser's own, which streams response bodies. */
export const streamFetch: typeof fetch = (input, init) => fetch(input, init);
