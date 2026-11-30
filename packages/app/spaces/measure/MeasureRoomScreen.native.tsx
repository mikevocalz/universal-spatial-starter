'use client';
import { useEffect } from 'react';
import { useRouter } from 'solito/navigation';
import { useStore as useZustand } from 'zustand';
import { useInstanceStore, useStore } from '@acme/ui';
import { Pressable, Text, TextInput, View } from '@acme/ui/tw';
import { ARStage, MeasureRoomScene, createMeasureStore, floorDistance, type MeasureStore } from '@acme/spatial/ar';
import { arCopy } from '../../copy/ar';
import { ARGate, TrackingHint, primaryAction, secondaryAction, useARPhase } from '../../ar/gate.native';
import { measuredRoomHref, parseHeightMm } from './measured-room';

function Readout({ store }: { store: MeasureStore }) {
  const widthM = useZustand(store, (s) => s.widthM);
  const depthM = useZustand(store, (s) => s.depthM);
  const live = useZustand(store, (s) => (s.start && s.aim ? floorDistance(s.start, s.aim) : null));
  const side = useZustand(store, (s) => s.side);
  const row = (label: string, value: number | null, active: boolean) => (
    <View className="flex-row items-baseline justify-between gap-4">
      <Text className="font-sans text-base text-text-muted">{label}</Text>
      <Text className={`font-sans text-xl tabular-nums ${active ? 'font-semibold text-text' : 'text-text-secondary'}`}>{value === null ? '–' : arCopy.metres(value)}</Text>
    </View>
  );
  return (
    <View accessibilityLiveRegion="polite" className="gap-1">
      {row(arCopy.widthLabel, widthM ?? (side === 'width' ? live : null), side === 'width' && widthM === null)}
      {row(arCopy.depthLabel, depthM ?? (side === 'depth' ? live : null), side === 'depth' && depthM === null)}
    </View>
  );
}

function Controls({ store }: { store: MeasureStore }) {
  const router = useRouter();
  const tracking = useZustand(store, (s) => s.tracking);
  const aim = useZustand(store, (s) => s.aim !== null);
  const start = useZustand(store, (s) => s.start !== null);
  const side = useZustand(store, (s) => s.side);
  const widthM = useZustand(store, (s) => s.widthM);
  const depthM = useZustand(store, (s) => s.depthM);
  const height = useInstanceStore(() => ({ text: '2700' }));
  const heightText = useStore(height, (s) => s.text);
  const heightMm = parseHeightMm(heightText);
  const done = widthM !== null && depthM !== null;

  const hint = tracking !== 'normal' ? arCopy.tracking[tracking] : done ? '' : !aim ? arCopy.measureAim : start ? arCopy.measureEnd(side) : arCopy.measureStart(side);
  const canMark = tracking === 'normal' && aim && !done;

  return (
    <View pointerEvents="box-none" className="absolute inset-0 justify-between px-4 pb-8 pt-4">
      <TrackingHint text={hint} />
      <View className="gap-4 bg-surface-raised p-4">
        <Readout store={store} />
        {done ? (
          <View className="gap-1">
            <Text className="font-sans text-sm font-semibold text-text">{arCopy.heightLabel}</Text>
            <TextInput
              aria-label={arCopy.heightLabel}
              keyboardType="number-pad"
              value={heightText}
              onChangeText={(text) => height.setState({ text })}
              className="min-h-12 border border-border-strong bg-bg px-3 font-sans text-lg text-text"
            />
            {heightMm === null ? <Text className="font-sans text-sm text-danger">{arCopy.heightProblem}</Text> : null}
          </View>
        ) : null}
        <View className="flex-row flex-wrap gap-3">
          {done ? (
            <Pressable
              role="button"
              disabled={heightMm === null}
              onPress={() => heightMm !== null && router.replace(measuredRoomHref(widthM, depthM, heightMm))}
              className={`${primaryAction} ${heightMm === null ? 'opacity-50' : ''}`}
            >
              <Text className="font-sans text-base font-semibold text-on-cta">{arCopy.useMeasurements}</Text>
            </Pressable>
          ) : (
            <Pressable role="button" disabled={!canMark} onPress={() => store.getState().mark()} className={`${primaryAction} ${canMark ? '' : 'opacity-50'}`}>
              <Text className="font-sans text-base font-semibold text-on-cta">{arCopy.markPoint}</Text>
            </Pressable>
          )}
          <Pressable role="button" disabled={!start && widthM === null} onPress={() => store.getState().undo()} className={`${secondaryAction} ${!start && widthM === null ? 'opacity-50' : ''}`}>
            <Text className="font-sans text-base font-semibold text-text">{arCopy.undo}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * Room capture v1 (docs/adr/0018): the floor's width and depth from two
 * marked points each on a detected horizontal surface, the ceiling height
 * typed in. The result opens a new room in the editor; nothing about the
 * room leaves the phone until the customer saves that project.
 */
export function MeasureRoomScreen() {
  const { phase, allow, resume } = useARPhase();
  const store = useInstanceStore(() => ({ measure: createMeasureStore() })).getState().measure;
  // A session after a pause starts the measuring over: the old points were in the old session's space.
  useEffect(() => {
    if (phase === 'running') store.getState().reset();
  }, [phase, store]);

  if (phase !== 'running') {
    return (
      <ARGate
        phase={phase}
        onAllow={() => void allow()}
        onResume={() => void resume()}
        heading={arCopy.measurePrimerHeading}
        reason={arCopy.measurePrimerReason}
        unsupportedBody={arCopy.measureUnsupportedBody}
        fallback={{ label: arCopy.enterByHand, href: '/spaces/new' }}
      />
    );
  }
  return (
    <View className="flex-1 bg-surface-sunken">
      <ARStage scene={MeasureRoomScene} sceneProps={{ store }} />
      <Controls store={store} />
    </View>
  );
}
