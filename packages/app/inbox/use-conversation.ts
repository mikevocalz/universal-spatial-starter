'use client';
/**
 * One open thread: its first page, the live stream after it, and older pages
 * on request (docs/adr/0006-messaging-transport.md, decision 2). The stream
 * resumes from the newest message it has, so a dropped connection or the
 * server's periodic close loses nothing; Payload stays the only store.
 */
import { PAYLOAD_API_PATH } from '@acme/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { payloadTransport } from '../account/auth-client';
import { fetchMessages, InboxError } from './api';
import { streamFetch } from './stream-fetch';
import type { Message } from './types';

export type ConnectionState = 'loading' | 'live' | 'reconnecting' | 'closed';

/** Backoff between reconnects, capped. */
const RETRY_MS = [1_000, 2_000, 5_000, 10_000, 30_000] as const;

const compareMessages = (a: Message, b: Message) => a.createdAt.localeCompare(b.createdAt) || Number(a.id) - Number(b.id);
const messageCursor = (message: Message) => `${message.createdAt}~${message.id}`;

function merge(current: readonly Message[], incoming: readonly Message[]): Message[] {
  if (incoming.length === 0) return current as Message[];
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort(compareMessages);
}

/** Reads `event:`/`data:` frames from a server-sent event body. */
async function readEvents(body: ReadableStream<Uint8Array>, onEvent: (event: string, data: string) => void, signal: AbortSignal): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      let end = buffer.indexOf('\n\n');
      while (end !== -1) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        let event = 'message';
        const data: string[] = [];
        for (const line of block.split('\n')) {
          if (line.startsWith('event:')) event = line.slice(6).trim();
          else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
        }
        if (data.length > 0) onEvent(event, data.join('\n'));
        end = buffer.indexOf('\n\n');
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** `enabled` is false until the session is known, so nothing is fetched signed out. */
export function useConversation(id: string, enabled = true) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [state, setState] = useState<ConnectionState>('loading');
  const [error, setError] = useState<string | undefined>();
  const [hasMore, setHasMore] = useState(false);
  const [scope, setScope] = useState({ id, enabled });
  if (scope.id !== id || scope.enabled !== enabled) {
    setScope({ id, enabled });
    setMessages([]);
    setHasMore(false);
    setState('loading');
    setError(undefined);
  }
  const cursor = useRef<Message | undefined>(undefined);

  const add = useCallback((incoming: readonly Message[]) => {
    setMessages((current) => merge(current, incoming));
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    cursor.current = undefined;

    // Advance only from the ordered server feed, not optimistic sends (a send
    // may be acknowledged ahead of an unseen older message from another user).
    const receive = (incoming: readonly Message[]) => {
      for (const item of incoming) {
        if (!cursor.current || compareMessages(item, cursor.current) > 0) cursor.current = item;
      }
      add(incoming);
    };
    const initialRead = new Date(Date.now() - 1).toISOString();

    const connect = async (): Promise<void> => {
      if (controller.signal.aborted) return;
      let gone = false;
      try {
        // The first connect reads the latest page; a reconnect reads what it missed.
        const page = await fetchMessages(id, cursor.current ? { after: messageCursor(cursor.current) } : undefined);
        if (controller.signal.aborted) return;
        if (cursor.current === undefined) setHasMore(page.hasMore);
        receive(page.messages);
        const transport = payloadTransport();
        const headers = { accept: 'text/event-stream', ...(transport.headers ? await transport.headers() : {}) };
        const query = `?after=${encodeURIComponent(cursor.current ? messageCursor(cursor.current) : page.readStartedAt ?? initialRead)}`;
        const response = await streamFetch(`${transport.baseUrl}${PAYLOAD_API_PATH}/conversations/${encodeURIComponent(id)}/stream${query}`, {
          headers,
          credentials: transport.credentials,
          signal: controller.signal,
        });
        if (response.status === 404 || response.status === 401) {
          gone = true;
          setError(response.status === 401 ? 'Sign in to read this conversation.' : 'This conversation is not available.');
          setState('closed');
          return;
        }
        if (!response.ok || response.body === null) throw new InboxError(`Stream answered ${response.status}.`, response.status);
        await readEvents(
          response.body,
          (event, data) => {
            if (event === 'ready') {
              attempt = 0;
              setState('live');
              setError(undefined);
            } else if (event === 'message') {
              receive([JSON.parse(data) as Message]);
            } else if (event === 'gone') {
              gone = true;
              setError('You are no longer on this conversation.');
              setState('closed');
            }
          },
          controller.signal,
        );
      } catch (caught) {
        if (controller.signal.aborted) return;
        if (caught instanceof InboxError && (caught.status === 404 || caught.status === 401)) {
          setError(caught.message);
          setState('closed');
          return;
        }
      }
      if (controller.signal.aborted || gone) return;
      // The server closes each stream after a few minutes; reconnect at once
      // after a clean close, with backoff after a failure.
      setState('reconnecting');
      const wait = RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)]!;
      attempt += 1;
      timer = setTimeout(() => void connect(), wait);
    };

    void connect();
    return () => {
      controller.abort();
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [id, enabled, add]);

  /** Loads the page before the oldest message held. */
  const loadOlder = useCallback(async () => {
    const oldest = messages[0];
    if (!oldest) return;
    const page = await fetchMessages(id, { before: messageCursor(oldest) });
    setHasMore(page.hasMore);
    add(page.messages);
  }, [id, messages, add]);

  return { messages, state, error, hasMore, loadOlder, add };
}
