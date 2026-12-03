'use client';
import { useEffect, type ReactNode } from 'react';
import { AppState, Linking } from 'react-native';
import { useRouter } from 'solito/navigation';
import { useInstanceStore, useStore } from '@acme/ui';
import { H2, P, Pressable, Text, View } from '@acme/ui/tw';
import { ScrollView } from '@acme/ui/scroll-view';
import { arSupported, cameraGranted, requestCamera } from '@acme/spatial/ar';
import { arCopy } from '../copy/ar';

export type ARPhase = 'checking' | 'unsupported' | 'primer' | 'denied' | 'running' | 'paused';

export const primaryAction =
  'min-h-12 items-center justify-center self-start bg-cta px-7 active:bg-cta-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
export const secondaryAction =
  'min-h-12 items-center justify-center self-start border border-border-strong px-7 active:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * The AR session's life on a phone screen: support check, the camera primer
 * before the system prompt (viroreact-comfort-safety-privacy §6.2), and a
 * pause whenever the app goes to the background, which unmounts the AR view
 * and so turns the camera off. System permission prompts do not count. Coming back needs a tap on Resume; the
 * session never restarts behind the customer's back.
 */
export function useARPhase() {
  const store = useInstanceStore<{ phase: ARPhase; asking: boolean }>(() => ({ phase: 'checking', asking: false }));
  const phase = useStore(store, (s) => s.phase);

  /** Applies a result only while the app is in front, so the camera never starts behind the customer's back. */
  const settle = (next: ARPhase) => store.setState({ phase: next === 'running' && AppState.currentState !== 'active' ? 'paused' : next });

  /** System prompts (camera, photos) move iOS to `inactive` and Android to `background`; those are not the customer leaving. */
  const ask = async <T,>(prompt: () => Promise<T>): Promise<T> => {
    store.setState({ asking: true });
    try {
      return await prompt();
    } finally {
      store.setState({ asking: false });
    }
  };

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const next: ARPhase = !(await arSupported()) ? 'unsupported' : (await cameraGranted()) ? 'running' : 'primer';
        if (live) settle(next);
      } catch {
        if (live) settle('unsupported');
      }
    })();
    const subscription = AppState.addEventListener('change', (state) => {
      const { phase: current, asking } = store.getState();
      if (asking) return;
      // `inactive` alone (Control Center, a notification pulled down) keeps the session; leaving for the background ends it.
      if (state === 'background' && current === 'running') store.setState({ phase: 'paused' });
    });
    return () => {
      live = false;
      subscription.remove();
    };
    // settle reads only the store and AppState.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  const allow = async () => {
    try {
      settle((await ask(requestCamera)) ? 'running' : 'denied');
    } catch {
      settle('denied');
    }
  };
  const resume = async () => {
    try {
      settle((await cameraGranted()) ? 'running' : 'denied');
    } catch {
      settle('denied');
    }
  };
  return { phase, allow, resume, ask };
}

function Panel({ heading, body, children }: { heading: string; body: string; children?: ReactNode }) {
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-4 px-4 pb-16 pt-8">
      <H2 className="my-0 font-display text-2xl font-semibold text-text">{heading}</H2>
      <P className="my-0 font-sans text-lg text-text-muted">{body}</P>
      {children}
    </ScrollView>
  );
}

function Action({ label, onPress, primary = false }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable role="button" onPress={onPress} className={primary ? primaryAction : secondaryAction}>
      <Text className={`font-sans text-base font-semibold ${primary ? 'text-on-cta' : 'text-text'}`}>{label}</Text>
    </Pressable>
  );
}

/**
 * Everything but the running session. `fallback` is the way forward without
 * AR (the piece's page, or typing a room's size); the primer's "Not now"
 * goes back and never asks again on its own.
 */
export function ARGate({
  phase,
  onAllow,
  onResume,
  heading,
  reason,
  unsupportedBody,
  fallback,
}: {
  phase: Exclude<ARPhase, 'running'>;
  onAllow: () => void;
  onResume: () => void;
  heading: string;
  reason: string;
  unsupportedBody: string;
  fallback: { label: string; href: string };
}) {
  const router = useRouter();
  const leave = () => router.replace(fallback.href);
  switch (phase) {
    case 'checking':
      return <View aria-busy accessibilityLabel={arCopy.checking} className="flex-1 bg-bg" />;
    case 'unsupported':
      return (
        <Panel heading={arCopy.unsupportedHeading} body={unsupportedBody}>
          <Action label={fallback.label} onPress={leave} primary />
        </Panel>
      );
    case 'primer':
      return (
        <Panel heading={heading} body={reason}>
          <View className="gap-2 border-t border-border pt-4">
            <Text className="font-sans text-base text-text">{arCopy.primerOnDevice}</Text>
            <Text className="font-sans text-base text-text">{arCopy.primerRetention}</Text>
          </View>
          <View className="flex-row flex-wrap gap-3">
            <Action label={arCopy.primerContinue} onPress={onAllow} primary />
            <Action label={arCopy.primerNotNow} onPress={() => router.back()} />
          </View>
        </Panel>
      );
    case 'denied':
      return (
        <Panel heading={arCopy.deniedHeading} body={arCopy.deniedBody}>
          <View className="flex-row flex-wrap gap-3">
            <Action label={arCopy.openSettings} onPress={() => void Linking.openSettings()} primary />
            <Action label={fallback.label} onPress={leave} />
          </View>
        </Panel>
      );
    case 'paused':
      return (
        <Panel heading={arCopy.pausedHeading} body={arCopy.pausedBody}>
          <Action label={arCopy.resume} onPress={onResume} primary />
        </Panel>
      );
  }
}

/** The tracking line over the camera view; empty while tracking is normal. */
export function TrackingHint({ text }: { text: string }) {
  if (!text) return null;
  return (
    <View accessibilityLiveRegion="polite" className="self-center bg-surface-raised px-4 py-3">
      <Text className="text-center font-sans text-base text-text">{text}</Text>
    </View>
  );
}
