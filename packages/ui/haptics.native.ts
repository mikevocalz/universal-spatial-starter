'use client';
import { TurboModuleRegistry, type TurboModule } from 'react-native';
import { createSystemHaptics, type PulsarPlayer } from './system-haptics';

/**
 * The four kit effects use Pulsar 1.7's system preset identifiers directly.
 * Keep react-native-pulsar installed for autolinking, but do not load its
 * entire JavaScript preset catalog for four native calls.
 */
type PulsarModule = TurboModule & PulsarPlayer;

export const haptics = createSystemHaptics(
  () => TurboModuleRegistry.get<PulsarModule>('RNPulsar') ?? null,
  (error) => {
    console.warn(
      '[haptics] react-native-pulsar is unavailable, haptics are disabled. Rebuild the native app to link it.',
      error,
    );
  },
);
