'use client';
import { useEffect, useRef } from 'react';
import { conciergeRequestId } from './concierge-request-id';
import { Link } from 'solito/link';
import { useSensitiveScreen } from '@acme/analytics/client';
import { ErrorMessage, OptionPicker, Textarea } from '@acme/ui';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { clearConciergeText, fetchConciergeText, InboxError, sendConciergeText, type ConciergeTextTurn } from '../../inbox/api';
import { auth } from '../../account/auth-client';
import { ActionButton, LiveStatus } from '../account/parts';
import { useFields } from './local-state';

const failure = (error: unknown) => error instanceof InboxError ? error.message : 'Atelier Concierge could not respond.';

export function ConciergeText({ instance, heading = 'Atelier AI Concierge', initialPrompt = '' }: { instance: string; heading?: string; initialPrompt?: string }) {
  const [{ available, turns, prompt, language, sending, error, clearing, clearConfirm }, set] = useFields<{
    available: boolean; turns: ConciergeTextTurn[]; prompt: string; language: string; sending: boolean;
    error: string | undefined; clearing: boolean; clearConfirm: boolean;
  }>(() => ({ available: false, turns: [], prompt: initialPrompt, language: 'auto', sending: false, error: undefined, clearing: false, clearConfirm: false }));
  const active = useRef(0);
  const busy = useRef(false);
  const retry = useRef<{ prompt: string; requestId: string; language: string } | undefined>(undefined);
  useEffect(() => {
    const token = ++active.current;
    void fetchConciergeText().then((value) => {
      if (active.current !== token) return;
      set('available', value.available);
      set('turns', value.turns);
    }).catch(() => {
      // Existing human Inbox remains usable if the optional concierge endpoint is down.
    });
    return () => { active.current = token + 1; };
  }, [set]);

  useSensitiveScreen(available);
  if (!available) return null;
  const id = `atelier-concierge-${instance}`;
  const submit = async () => {
    const value = prompt.trim();
    if (!value || busy.current) return;
    busy.current = true;
    const token = active.current;
    set('sending', true);
    set('error', undefined);
    try {
      const work = retry.current?.prompt === value && retry.current.language === language ? retry.current : { prompt: value, requestId: conciergeRequestId(), language };
      retry.current = work;
      const turn = await sendConciergeText(work);
      if (active.current === token) {
        set('turns', (history) => [...history.filter((item) => item.requestId !== turn.requestId), turn].slice(-24));
        set('prompt', '');
      }
      retry.current = undefined;
    } catch (caught) {
      if (active.current === token) set('error', failure(caught));
    } finally {
      busy.current = false;
      if (active.current === token) set('sending', false);
    }
  };
  const clear = async () => {
    if (busy.current) return;
    busy.current = true;
    const token = active.current;
    set('clearing', true);
    set('error', undefined);
    try {
      await clearConciergeText();
      retry.current = undefined;
      if (active.current === token) {
        set('clearConfirm', false);
        set('turns', []);
        set('prompt', '');
      }
    } catch (caught) {
      if (active.current === token) set('error', failure(caught));
    } finally {
      busy.current = false;
      if (active.current === token) set('clearing', false);
    }
  };
  return (
    <Section aria-labelledby={id} className="ph-no-capture gap-4 border-t border-border py-6">
      <H2 id={id} className="my-0 font-display text-2xl font-semibold text-text">{heading}</H2>
      <P className="my-0 font-sans text-base text-text-muted">
        This is AI, not an Atelier advisor. Sending a message allows AI to process it and saves the exchange in your account. Do not share payment details or private information.
      </P>
      {turns.length ? (
        <View role="list" className="gap-4">
          {turns.map((turn) => (
            <View key={turn.requestId} role="listitem" className="gap-2">
              <Text className="font-sans text-sm font-semibold text-text-muted">You</Text>
              <Text className="font-sans text-base text-text">{turn.prompt}</Text>
              <Text className="font-sans text-sm font-semibold text-text-muted">Atelier AI Concierge</Text>
              <Text className="font-sans text-base text-text">{turn.reply}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <OptionPicker label="Reply language" value={language} onValueChange={(value) => {
        if (!busy.current) {
          retry.current = undefined;
          set('language', value);
        }
      }} options={[{ value: 'auto', label: 'Auto' }, { value: 'en', label: 'English' }, { value: 'es', label: 'Español' },
        { value: 'fr', label: 'Français' }]} />
      <Textarea label="Message the AI concierge" value={prompt} onChangeText={(value) => {
        if (!busy.current) {
          retry.current = undefined;
          set('prompt', value);
        }
      }} maxLength={2000} numberOfLines={3} />
      <LiveStatus>
        {sending ? <Text className="font-sans text-sm text-text-muted">Waiting for the concierge reply…</Text> : null}
        <ErrorMessage message={error} />
      </LiveStatus>
      <View className="flex-row flex-wrap gap-3">
        <ActionButton title={sending ? 'Sending…' : 'Send to AI'} loading={sending} disabled={!prompt.trim() || clearing} onPress={() => void submit()} />
        <Link href="/consultations"><Text className="font-sans text-base font-semibold text-text underline">Book a human consultation</Text></Link>
      </View>
      {turns.length && clearConfirm ? (
        <View className="gap-2">
          <Text className="font-sans text-base text-text">Clear the chat history kept by Atelier? This cannot be undone.</Text>
          <View className="flex-row flex-wrap gap-3">
            <ActionButton title="Clear chat" loading={clearing} disabled={sending} look="secondary" onPress={() => void clear()} />
            <ActionButton title="Cancel" disabled={clearing} look="secondary" onPress={() => set('clearConfirm', false)} />
          </View>
        </View>
      ) : turns.length ? <ActionButton title="Clear AI chat history" disabled={sending} look="secondary" onPress={() => set('clearConfirm', true)} /> : null}
    </Section>
  );
}

/** Mounted only when the optional product entry-point flag is explicitly set. */
export function ProductConciergeText({ title }: { title: string }) {
  const session = auth().useSession();
  if (session.isPending || !session.user) return null;
  return <ConciergeText key={`${session.user.id}:${title}`} instance="product" heading="Ask Atelier AI about this product"
    initialPrompt={`I’m looking at ${title.slice(0, 140)}. `} />;
}
