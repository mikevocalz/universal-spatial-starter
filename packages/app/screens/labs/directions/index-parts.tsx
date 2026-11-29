'use client';
import { Link } from 'solito/link';
import { Header, Text } from '@acme/ui/tw';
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
