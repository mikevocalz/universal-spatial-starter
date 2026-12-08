'use client';
import { Button } from '@acme/ui/Button';
import { OptionPicker } from '@acme/ui/OptionPicker';
import { ResponsiveDialog } from '@acme/ui/ResponsiveDialog';
import { Text, View } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { catalogCopy as catalogInterface } from '../../copy/catalog';
import type { CatalogInterface } from '../../copy/storefront-interface';

interface Props {
  copy?: CatalogInterface;
  selected: string;
  categories: readonly { id: string; name: string }[];
  loading: boolean;
  onRetry: () => void;
  onApply: (id: string) => void;
  onClose: () => void;
}

export default function CatalogFilterSheet({ selected, categories, loading, onRetry, onApply, onClose, copy = catalogInterface }: Props) {
  const store = useInstanceStore(() => ({ category: selected }));
  const draft = useStore(store, s => s.category);
  return (
    <ResponsiveDialog open title={copy.filterTitle} closeLabel={copy.closeFilters} onClose={onClose} scrollableBody
      actions={<Button fullWidth title={copy.showResults} onPress={() => onApply(draft)} />}>
      <View className="gap-3">
        <OptionPicker label={copy.category} value={draft} onValueChange={category => store.setState({ category })}
          options={[{ value: '', label: copy.allCategories }, ...categories.map(c => ({ value: c.id, label: c.name }))]} />
        {categories.length === 0 ? <Text accessibilityLiveRegion="polite" className="text-text-muted">
          {loading ? copy.loadingCategories : copy.noCategories}
        </Text> : null}
        {!loading && !categories.length ? <Button variant="outline" title={copy.reloadCategories} onPress={onRetry} /> : null}
      </View>
    </ResponsiveDialog>
  );
}
