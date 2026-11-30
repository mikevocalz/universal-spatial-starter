'use client';
import { useSearchParams } from 'next/navigation';
import { RoomEditorScreen } from '@acme/app/spaces/RoomEditorScreen';

const whole = (value: string | null) => (value && /^\d+$/.test(value) ? Number(value) : undefined);

/** Reads the optional starting measurements (`?w=&d=&h=`) for a new room. */
export function RoomRoute({ id }: { id: string }) {
  const params = useSearchParams();
  const seed = { size: { widthMm: whole(params.get('w')), depthMm: whole(params.get('d')), heightMm: whole(params.get('h')) } };
  return <RoomEditorScreen key={id} id={id} seed={seed} />;
}
