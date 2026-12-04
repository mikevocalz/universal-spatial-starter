'use client';
import { disclosureRotateTransition } from '../motion-recipes/kit-grammar.ts';
import { KineticView, useKineticTransition } from '../motion-recipes/kinetic';
import { Pressable, Text, View } from '../tw';
import { ChevronRight } from '../icons';
import { haptics } from '../haptics';

export interface SidebarSectionProps {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Rail mode: icons only, no labels and no disclosure. */
  rail?: boolean;
  children: React.ReactNode;
}

/**
 * A collapsible group in the sidebar.
 *
 * The chevron rotates rather than swapping glyphs: a Kinetrell transition
 * (disclosureRotateTransition) on a node of its own, turning about its centre.
 *
 * In rail mode the section header disappears entirely instead of collapsing to
 * a truncated label — at 16rem there is no room for text, and a clipped word is
 * worse than none.
 */
export function SidebarSection({
  label,
  open,
  onOpenChange,
  rail,
  children,
}: SidebarSectionProps) {
  const chevron = useKineticTransition(disclosureRotateTransition, { rotate: open ? 90 : 0 });
  if (rail) {
    return <View className="gap-2">{children}</View>;
  }

  return (
    <View className="gap-1">
      <Pressable
        role="button"
        aria-label={label}
        aria-expanded={open}
        onPress={() => {
          haptics.selection();
          onOpenChange(!open);
        }}
        className="min-h-11 flex-row items-center gap-1.5 rounded-control px-1 py-1.5 transition-colors duration-fast hover:bg-surface-sunken motion-reduce:transition-none"
      >
        <KineticView transition={chevron}>
          <ChevronRight size={14} className="text-text-muted" />
        </KineticView>
        <Text className="flex-1 text-sm font-semibold text-text-muted md:text-base">
          {label}
        </Text>
      </Pressable>

      {/* Mounted only when open: a sidebar group is a list of navigable rows,
          and keeping them mounted-but-hidden would leave them in the
          accessibility tree and reachable by keyboard while invisible. */}
      {open ? <View className="gap-2 pl-2">{children}</View> : null}
    </View>
  );
}
