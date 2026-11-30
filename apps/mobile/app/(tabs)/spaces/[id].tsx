import { useLocalSearchParams } from 'expo-router';
import { RoomEditorScreen } from '@acme/app/spaces/RoomEditorScreen';

const whole = (value: string | undefined) => (value && /^\d+$/.test(value) ? Number(value) : undefined);

export default function RoomRoute() {
  const { id, w, d, h, measured } = useLocalSearchParams<{ id: string; w?: string; d?: string; h?: string; measured?: string }>();
  const seed = { size: { widthMm: whole(w), depthMm: whole(d), heightMm: whole(h) }, measuredWith: measured === 'ar-plane' ? ('ar-plane' as const) : ('manual' as const) };
  return <RoomEditorScreen key={id} id={id} seed={seed} />;
}
