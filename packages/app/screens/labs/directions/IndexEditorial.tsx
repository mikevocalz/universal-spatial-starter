import { heroImage, productImage, swatchImage, type ImageAsset } from '@acme/assets/images';
import { FixedPhoto as Photo } from '@acme/ui/FixedPhoto';
import { BentoGrid } from '@acme/ui/bento';
import { H2, Section, Text, View } from '@acme/ui/tw';
import { homeCopy } from '../../../storefront/copy/home';
import { directionLinks } from '../../../storefront/direction-links';
import { type, wide } from './index-style';

export function IndexEditorial({ base }: { base: string }) {
  const links = directionLinks(base);
  const b1 = homeCopy.b1;
  const caption = (title: string, body: string) => (
    <View className="gap-1 px-5 pt-4">
      <Text className={`${wide} text-lg font-semibold`}>{title}</Text>
      <Text className={`${type} text-base leading-relaxed text-text-muted`}>{body}</Text>
    </View>
  );
  const photo = (image: ImageAsset, alt: string, ratio: string, sizes: string) => (
    <Photo image={image} alt={alt} className={`w-full bg-surface-sunken ${ratio}`} sizes={sizes} />
  );
  return (
    <Section aria-labelledby="index-b1" className="w-full gap-6 px-4 pb-16 md:px-10">
      <H2 id="index-b1" className={`${wide} my-0 border-t border-border pt-5 text-2xl font-semibold`}>{b1.heading}</H2>
      <BentoGrid
        register="B1"
        aria-labelledby="index-b1"
        modules={[
          {
            id: 'room',
            dominant: true,
            span: { cols: 7, rows: 2 },
            compactOrder: 1,
            action: { label: b1.room.action, href: links.product('arc-sofa') },
            content: (
              <>
                {photo(productImage('arc-sofa', 'lifestyle'), b1.room.alt, 'aspect-[3/2] md:aspect-auto md:flex-1', '(min-width: 48rem) 58vw, 100vw')}
                {caption(b1.room.title, b1.room.body)}
              </>
            ),
          },
          {
            id: 'material',
            span: { cols: 5, rows: 1 },
            compactOrder: 2,
            action: { label: b1.material.action, href: links.product('solace-swivel-chair') },
            content: (
              <>
                {photo(swatchImage('ivory-boucle'), '', 'aspect-[3/1] md:aspect-auto md:min-h-24 md:flex-1', '(min-width: 48rem) 42vw, 100vw')}
                {caption(b1.material.title, b1.material.body)}
              </>
            ),
          },
          {
            id: 'daybed',
            span: { cols: 5, rows: 1 },
            compactOrder: 4,
            action: { label: b1.daybed.action, href: links.product('drift-daybed') },
            content: (
              <>
                {photo(productImage('drift-daybed', 'lifestyle'), b1.daybed.alt, 'aspect-[3/2] md:aspect-auto md:min-h-24 md:flex-1', '(min-width: 48rem) 42vw, 100vw')}
                {caption(b1.daybed.title, b1.daybed.body)}
              </>
            ),
          },
          {
            id: 'walnut',
            span: { cols: 4, rows: 1 },
            compactOrder: 3,
            action: { label: b1.walnut.action, href: links.product('form-lounge-chair') },
            content: (
              <>
                {photo(productImage('form-lounge-chair', 'packshot'), b1.walnut.alt, 'aspect-[4/5] md:aspect-auto md:min-h-40 md:flex-1', '(min-width: 48rem) 33vw, 100vw')}
                {caption(b1.walnut.title, b1.walnut.body)}
              </>
            ),
          },
          {
            id: 'dining',
            span: { cols: 8, rows: 1 },
            compactOrder: 5,
            action: { label: b1.dining.action, href: links.product('terra-dining-table') },
            content: (
              <>
                {photo(heroImage('collection-dining-hero'), b1.dining.alt, 'aspect-video md:aspect-auto md:min-h-40 md:flex-1', '(min-width: 48rem) 66vw, 100vw')}
                {caption(b1.dining.title, b1.dining.body)}
              </>
            ),
          },
        ]}
      />
    </Section>
  );
}
