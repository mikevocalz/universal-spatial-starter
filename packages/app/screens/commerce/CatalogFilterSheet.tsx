'use client';
import { Button } from '@acme/ui/Button';
import { OptionPicker } from '@acme/ui/OptionPicker';
import { ResponsiveDialog } from '@acme/ui/ResponsiveDialog';
import { Text, View } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { catalogCopy } from '../../copy/catalog';

interface Props {
  selected: string;
  categories: readonly { id: string; name: string }[];
  loading: boolean;
  onRetry: () => void;
  onApply: (id: string) => void;
  onClose: () => void;
}

export default function CatalogFilterSheet({ selected, categories, loading, onRetry, onApply, onClose }: Props) {
  const store = useInstanceStore(() => ({ category: selected }));
  const draft = useStore(store, s => s.category);
  return (
    <ResponsiveDialog open title="Filter furniture" closeLabel="Close filters" onClose={onClose} scrollableBody
      actions={<Button fullWidth title="Show results" onPress={() => onApply(draft)} />}>
      <View className="gap-3">
        <OptionPicker label="Category" value={draft} onValueChange={category => store.setState({ category })}
          options={[{ value: '', label: catalogCopy.allCategories }, ...categories.map(c => ({ value: c.id, label: c.name }))]} />
        {categories.length === 0 ? <Text accessibilityLiveRegion="polite" className="text-text-muted">
          {loading ? 'Loading categories…' : 'No categories available.'}
        </Text> : null}
        {!loading && !categories.length ? <Button variant="outline" title="Reload categories" onPress={onRetry} /> : null}
      </View>
    </ResponsiveDialog>
  );
}
