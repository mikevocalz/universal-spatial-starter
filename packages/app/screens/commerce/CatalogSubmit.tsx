'use client';
import { Button, Text } from '@acme/ui/html/elements';
import { CONTROL_BASE, CONTROL_HEIGHT, CONTROL_LABEL, CONTROL_PAD, LOOK_FACE } from '@acme/ui/control-look';

/** Fixed web kit control: ready immediately without code for unrelated neon, busy, or destructive looks. */
export function CatalogSubmit({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Button type="button" onClick={onPress} className={`inline-flex ${CONTROL_BASE} ${CONTROL_HEIGHT.md} ${CONTROL_PAD.md} ${LOOK_FACE.outline.face} self-start`}>
      <Text className={`font-display tracking-wide ${CONTROL_LABEL.md} ${LOOK_FACE.outline.label} whitespace-nowrap`}>{title}</Text>
    </Button>
  );
}
