'use client';
import { Link } from 'solito/link';
import { Header, Pressable, Text, View } from '@acme/ui/tw';
import { brandCopy } from '../../../storefront/copy/brand';
import { BagLink, type DirectionLinks } from '../../../storefront/parts';

// Direction C, "Index": a material library where you choose the cloth first
// and the furniture follows. Cool travertine ground, Archivo at two widths
// (expanded for names and headlines, normal for reading), sage wool as the
// accent. The signature is the material rail on the first screen: choose a
// cloth and the index below narrows to the pieces made in it.

export const wide = 'font-display text-text';
export const type = 'font-sans text-text';
/**
 * The one filled action per screen, and the only place the sage `cta` colour
 * appears. In forced colours the fill is dropped, so a `ButtonText` border
 * keeps the button's boundary.
 */
export const action =
  'min-h-12 items-center justify-center bg-cta px-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus hover:opacity-90 forced-colors:border-2 forced-colors:border-[color:ButtonText]';

/**
 * Selected-state border for a material tile, row or strip. It is drawn in the
 * ink (`text`) colour, not sage: sage has one job, the filled action, and a
 * sage ring around the sage wool tile would vanish. In forced colours
 * (Windows High Contrast repaints every border the same) the chosen one takes
 * the system Highlight colour and the rest Canvas; the bold, underlined name
 * and "Selected" text carry it too.
 */
export const chosenBorder = (selected: boolean) =>
  selected ? 'border-text forced-colors:border-[color:Highlight]' : 'border-transparent forced-colors:border-[color:Canvas]';

/**
 * A packshot's mat: a raised panel with a hairline edge and a fixed inset, so
 * the seamless warm-white backdrop reads as a framed print on the travertine
 * ground and, in dark mode, as an intended light rectangle on the night ground.
 */
export const mat = 'border border-border bg-surface-raised p-2';

export function Masthead({ links }: { links: DirectionLinks }) {
  return (
    <Header className="w-full flex-row items-center justify-between border-b border-border px-4 py-2 md:px-10">
      <Link href={links.home}>
        <Text className={`${wide} min-h-11 py-2 text-xl font-bold`}>{brandCopy.wordmark}</Text>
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
