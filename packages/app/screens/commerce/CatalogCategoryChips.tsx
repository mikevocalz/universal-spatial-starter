'use client';
import { CHIP_FACE } from '@acme/ui/control-look';
import { Pressable, Text, View } from '@acme/ui/tw';
import { catalogCopy } from '../../copy/catalog';

/** A category filter: the kit chip, pressed while it is the active filter. */
function Choice({ title, active, onPress }: { title: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable role="button" aria-pressed={active} onPress={onPress} className={`${CHIP_FACE.base} ${active ? CHIP_FACE.selected : CHIP_FACE.rest}`}>
      <Text className={`${CHIP_FACE.label} ${active ? 'font-semibold' : ''}`}>{title}</Text>
    </Pressable>
  );
}

export function CatalogCategoryChips({ categories, selected, onSelect }: {
  categories: readonly { id: string; name: string }[]; selected: string; onSelect(id: string): void;
}) {
  return (
    <View role="group" aria-label={catalogCopy.categoryLabel} className="-mx-4 min-w-0 flex-row flex-nowrap gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 lg:flex-1">
      <Choice title={catalogCopy.allCategories} active={!selected} onPress={() => onSelect('')} />
      {categories.map(({ id, name }) => <Choice key={id} title={name} active={selected === id} onPress={() => onSelect(id)} />)}
    </View>
  );
}
