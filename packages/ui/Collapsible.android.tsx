'use client';
import { Collapsible as ExpoCollapsible } from '@expo/ui';
import { MaterialHost } from './material-host.android.tsx';
import type { CollapsibleProps } from './Collapsible.types';

/**
 * Disclosure section, rendered by `@expo/ui`. Android: the same universal
 * component as Collapsible.native.tsx, in the kit's MaterialHost so it takes
 * dynamic colour or the ATELIER roles.
 *
 * Controlled rather than self-managing: the open state belongs to the caller,
 * so a sidebar's expanded rows survive the pane collapsing to zero width, and
 * several sections can be coordinated (accordion behaviour) without the
 * component owning state it cannot see.
 *
 * Its children are native views, so this hosts `@expo/ui` content — not kit
 * components, which a native container cannot lay out.
 */
export function Collapsible({ label, isOpen, onOpenChange, children }: CollapsibleProps) {
  return (
    <MaterialHost matchContents>
      <ExpoCollapsible label={label} isOpen={isOpen} onOpenChange={onOpenChange}>
        {children}
      </ExpoCollapsible>
    </MaterialHost>
  );
}
