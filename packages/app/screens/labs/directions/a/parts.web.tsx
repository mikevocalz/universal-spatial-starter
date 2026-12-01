'use client';
import type { ReactNode } from 'react';
import { Link } from 'solito/link';
import { imageByKey, swatchImage } from '@acme/assets/images';
import { Photo, type PhotoSource } from '@acme/ui/Photo';
import { BagCountAnchor, BagTravelLayer } from '@acme/ui/motion-recipes';
import { SmoothScrollArea } from '@acme/ui/motion-recipes/web';
import { Footer, Header, Text, View } from '@acme/ui/tw';
import type { ImageRef } from '../../../../content/model';
import { useBagCount } from '../../../../storefront/bag';
import { sampleBookShared as copy } from '../../../../storefront/copy/sample-book';
import { MATERIALS, type MaterialId } from '../../../../storefront/materials';
import { formatMoney, type Money } from '../../../../storefront/money';

export const BASE = '/labs/directions/a';
export const links = {
  home: BASE,
  product: (handle: string) => `${BASE}/products/${handle}`,
  collection: (slug: string) => `${BASE}/collections/${slug}`,
  /** The store's own bag: Medusa's cart, the one Add to bag fills. */
  bag: '/bag',
};

/** Display: Anybody at width 150, the stamped index-tab face. */
export const display = 'font-display font-stretch-extra-expanded tracking-tight text-text';
/** Sub-heads: Anybody at width 125. */
export const wide = 'font-display font-stretch-expanded text-text';
/** Reading: Anybody at width 100. */
export const reading = 'font-sans text-text';
/** Specification: IBM Plex Mono. The face constants carry `text-text` (react-native-web's own text colour beats the base-layer default, so every text names its colour). Where a text needs another colour, it does not use a constant, so two important colour utilities never compete. */
export const spec = 'font-mono text-text';

/** `data-wd-crop`: Web Designer Pro's scan reads a word cut by the frame as deliberate (react-native-web writes dataSet as data-*). */
export const cropped = { dataSet: { wdCrop: 'true' } } as object;
/** `data-wd-float`: an element laid over type or a photograph on purpose. */
export const floated = { dataSet: { wdFloat: 'true' } } as object;

export const action =
  'min-h-12 flex-row items-center justify-center bg-cta px-6 hover:bg-cta-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

const fallbackPlaceholder = imageByKey('swatches/travertine').placeholder;
export const photoOf = (ref: ImageRef): PhotoSource => (ref.kind === 'bundled' ? imageByKey(ref.key) : { src: ref.url, placeholder: fallbackPlaceholder });
export const swatchOf = (id: MaterialId) => swatchImage(id);
export const familyOf = (id: MaterialId) => MATERIALS.find((m) => m.id === id)?.family ?? 'Upholstery';

/** A price as Medusa sent it, in the mono spec face with tabular figures; never computed here. */
export function SpecPrice({ money, from, className }: { money: Money | null; from?: boolean; className?: string }) {
  if (!money) return <Text className={`font-mono text-sm text-text-muted ${className ?? ''}`}>{copy.priceUnavailable}</Text>;
  return (
    <Text className={`${spec} tabular-nums lining-nums ${className ?? ''}`}>
      {from ? `${copy.fromPrefix} ` : ''}
      {formatMoney(money)}
    </Text>
  );
}

/** A row of the pieces' cloths as small real swatches, each named for assistive tech. */
export function ClothChips({ cloths, size = 'size-4' }: { cloths: readonly MaterialId[]; size?: string }) {
  return (
    <View className="flex-row flex-wrap gap-1">
      {cloths.map((id) => (
        <View key={id} role="img" aria-label={MATERIALS.find((m) => m.id === id)?.name ?? id} className={`${size} overflow-hidden`}>
          <Photo image={swatchOf(id)} alt="" className="h-full w-full" sizes="32px" />
        </View>
      ))}
    </View>
  );
}

function Masthead() {
  const count = useBagCount();
  return (
    <Header className="sticky top-0 z-30 w-full flex-row items-center justify-between border-b border-border bg-bg px-4 md:px-8">
      <Link href={links.home}>
        <View aria-label={copy.homeLabel} className="min-h-14 justify-center">
          <Text className={`${display} text-xl font-black leading-none md:text-2xl`}>{copy.wordmark}</Text>
        </View>
      </Link>
      <Link href={links.bag}>
        <View aria-label={copy.bagCount(count)} className="min-h-11 flex-row items-center gap-2 px-1">
          <Text className={`${reading} text-base`}>{copy.bag}</Text>
          <BagCountAnchor>
            <Text className="min-w-7 bg-text px-2 text-center font-mono text-sm leading-6 text-text-inverse tabular-nums">{count}</Text>
          </BagCountAnchor>
        </View>
      </Link>
    </Header>
  );
}

/**
 * The direction's frame: `SmoothScrollArea` in document mode, so Lenis
 * (kinetrell/web/lenis `createKinetrellLenis`, on GSAP's ticker through
 * kinetrell/web/gsap-lenis `connectGsapLenis`) smooths the window itself and
 * the page is one document for capture tools and the browser. The masthead
 * sticks to the top; the bag-travel layer sits over everything.
 */
export function SampleBookFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <SmoothScrollArea scroller="document" label={copy.scrollRegion} className="w-full bg-bg" contentClassName="min-h-dvh">
        <Masthead />
        {children}
        <Footer className="w-full overflow-hidden border-t border-border px-4 pt-8 md:px-8">
          <Text className={`font-mono max-w-content-measure text-sm text-text-muted`}>{copy.footer}</Text>
          <Text {...cropped} aria-hidden className={`${display} -mb-[0.3em] mt-6 select-none whitespace-nowrap text-[13.5vw] font-black leading-none`}>
            {copy.wordmark}
          </Text>
        </Footer>
      </SmoothScrollArea>
      <BagTravelLayer />
    </>
  );
}
