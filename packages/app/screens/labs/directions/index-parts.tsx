'use client';
import { Link } from 'solito/link';
import { Header, Pressable, Text, View } from '@acme/ui/tw';
import { BagLink, type DirectionLinks } from '../../../storefront/parts';

// Direction C, "Index": a material library where you choose the cloth first
// and the furniture follows. Cool travertine ground, Archivo at two widths
// (expanded for names and headlines, normal for reading), sage wool as the
// accent. The signature is the material rail on the first screen: choose a
// cloth and the index below narrows to the pieces made in it.

export const wide = 'font-display text-text';
export const type = 'font-sans text-text';
export const action =
  'min-h-12 items-center justify-center bg-cta px-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus hover:opacity-90';

/**
 * Selected-state border for a material tile or row. The accent ring alone
 * would vanish in forced colours (Windows High Contrast repaints every border
 * the same), so there the chosen one takes the system Highlight colour and
 * the rest the Canvas colour; the bold name and "Selected" text carry it too.
 */
export const chosenBorder = (selected: boolean) =>
  selected ? 'border-accent forced-colors:border-[color:Highlight]' : 'border-transparent forced-colors:border-[color:Canvas]';

export function Masthead({ links }: { links: DirectionLinks }) {
  return (
    <Header className="w-full flex-row items-center justify-between border-b border-border px-4 py-2 md:px-10">
      <Link href={links.home}>
        <Text className={`${wide} min-h-11 py-2 text-xl font-bold`}>ATELIER</Text>
      </Link>
      <BagLink href={links.bag} labelClassName={`${type} text-base`} />
    </Header>
  );
}

/** A state line (offline, a failed price): a rule on the left, the sentence, and an optional action. */
export function Notice({ text, actionLabel, onAction }: { text: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View role="status" className="w-full flex-row flex-wrap items-center gap-x-4 gap-y-1 border-l-4 border-text bg-surface-raised px-4 py-3">
      <Text className={`${type} min-w-0 flex-1 basis-64 text-pretty text-base leading-relaxed`}>{text}</Text>
      {actionLabel && onAction ? (
        <Pressable role="button" onPress={onAction} className="min-h-11 justify-center focus-visible:outline-2 focus-visible:outline-focus">
          <Text className={`${type} text-base font-semibold underline`}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
