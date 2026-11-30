import { fetch as expoFetch } from 'expo/fetch';

/**
 * The fetch the Inbox stream reads with on native. React Native's global
 * fetch buffers the whole body; `expo/fetch` streams it, which server-sent
 * events need (docs/adr/0006-messaging-transport.md, decision 2).
 */
export const streamFetch = expoFetch as unknown as typeof fetch;
