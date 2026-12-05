export interface PulsarPlayer {
  Pulsar_play(name: string): void;
}

// Kept in lockstep with react-native-pulsar's System presets by the ABI test.
const systemPresets = {
  tap: 'SystemImpactLight',
  success: 'SystemNotificationSuccess',
  warning: 'SystemNotificationWarning',
  selection: 'SystemSelection',
} as const;

export function createSystemHaptics(
  getPlayer: () => PulsarPlayer | null,
  unavailable: (error?: unknown) => void,
) {
  let player: PulsarPlayer | null | undefined;

  const play = (name: keyof typeof systemPresets) => () => {
    if (player === undefined) {
      // Resolve lazily so JS-only reloads and clients without the module can
      // render. Read the prototype member before caching, as Pulsar does.
      try {
        const loaded = getPlayer();
        player = typeof loaded?.Pulsar_play === 'function' ? loaded : null;
      } catch (error) {
        player = null;
        unavailable(error);
        return;
      }
      if (player === null) unavailable();
    }
    try {
      player?.Pulsar_play(systemPresets[name]);
    } catch {
      // A haptic failure during a press must not interrupt the action.
    }
  };

  return {
    tap: play('tap'),
    success: play('success'),
    warning: play('warning'),
    selection: play('selection'),
  };
}
