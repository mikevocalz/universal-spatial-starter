'use client';
import { Button } from '@acme/ui/Button';

export function CatalogSubmit({ title, onPress }: { title: string; onPress: () => void }) {
  return <Button variant="outline" title={title} onPress={onPress} />;
}
