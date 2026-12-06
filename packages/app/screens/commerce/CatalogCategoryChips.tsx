'use client';
import { CHIP_FACE } from '@acme/ui/control-look';
import { Pressable, Text, View } from '@acme/ui/tw';
import { catalogCopy } from '../../copy/catalog';

/** A category filter: the kit chip, pressed while it is the active filter. */
function Choice({ title, compactTitle, active, onPress }: { title: string; compactTitle?: string; active: boolean; onPress: () => void }) {
  const labelClass = `${CHIP_FACE.label} ${active ? 'font-semibold' : ''}`;
  return (
    <Pressable role="button" aria-pressed={active} onPress={onPress} className={`${CHIP_FACE.base} shrink-0 ${active ? CHIP_FACE.selected : CHIP_FACE.rest}`}>
      {compactTitle && <Text className={`${labelClass} md:hidden`}>{compactTitle}</Text>}
      <Text className={compactTitle ? `${labelClass} hidden md:flex` : labelClass}>{title}</Text>
    </Pressable>
  );
}

export function CatalogCategoryChips({ categories, selected, onSelect }: {
  categories: readonly { id: string; name: string }[]; selected: string; onSelect(id: string): void;
}) {
  return (
    <View role="group" aria-label={catalogCopy.categoryLabel} className="-mx-4 min-w-0 flex-row flex-nowrap gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 lg:flex-1">
      <Choice title={catalogCopy.allCategories} compactTitle={catalogCopy.allCategoriesCompact} active={!selected} onPress={() => onSelect('')} />
      {categories.map(({ id, name }) => <Choice key={id} title={name} active={selected === id} onPress={() => onSelect(id)} />)}
    </View>
  );
}
