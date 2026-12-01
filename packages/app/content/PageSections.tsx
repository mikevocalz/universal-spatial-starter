'use client';
import { Link } from 'solito/link';
import { BentoGrid } from '@acme/ui/bento';
<<<<<<< ours
import { Photo } from '@acme/ui/Photo';
=======
import { ImageReveal, SharedElementSource } from '@acme/ui/motion-recipes';
import { Photo, type PhotoSource } from '@acme/ui/Photo';
>>>>>>> theirs
import { H1, H2, P, Section, Text, View } from '@acme/ui/tw';
import type { Hero, PageView, Section as PageSection } from './model';
import { ModelStage } from './ModelStage';
import { photoSource } from './photo-source';

// Renders a Payload page on web (semantic HTML through react-native-web) and
// in the app (React Native views), from the typed sections in ./model. The
// type scale and spacing follow the W1 directions (docs/design/DIRECTIONS.md):
// Archivo display for names and headings, the sans for reading, one CTA tone.

const display = 'font-display text-text';
const reading = 'font-sans text-text';
const action =
  'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

function Action({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href}>
      <View className={action}>
        <Text className="font-sans text-base font-semibold text-on-cta">{label}</Text>
      </View>
    </Link>
  );
}

function HeroView({ hero }: { hero: Hero }) {
  const words = (
    <View className="max-w-content-measure gap-4">
      <H1 className={`${display} my-0 text-4xl font-bold leading-none md:text-6xl`}>{hero.heading}</H1>
      {hero.body ? <P className={`${reading} my-0 text-lg leading-relaxed text-text-muted`}>{hero.body}</P> : null}
      {hero.action ? <Action href={hero.action.href} label={hero.action.label} /> : null}
    </View>
  );
  if (hero.impact === 'low' || !hero.image) return <View className="px-4 pt-8 md:px-10">{words}</View>;
  if (hero.impact === 'medium') {
    return (
      <View className="gap-8 px-4 pt-8 md:flex-row md:items-end md:px-10">
        <Photo image={photoSource(hero.image)} alt={hero.image.alt} className="aspect-[4/5] w-full bg-surface-sunken md:basis-1/2" sizes="(min-width: 48rem) 50vw, 100vw" priority />
        <View className="md:flex-1">{words}</View>
      </View>
    );
  }
  return (
    <View>
      <Photo image={photoSource(hero.image)} alt={hero.image.alt} className="aspect-[4/5] w-full bg-surface-sunken sm:aspect-[21/9]" sizes="100vw" priority />
      <View className="relative mx-4 -mt-16 bg-bg px-4 pt-6 sm:-mt-20 md:mx-10 md:px-8 md:pt-10">{words}</View>
    </View>
  );
}

function SectionView({ section }: { section: PageSection }) {
  const headingId = `section-${section.key}`;
  switch (section.kind) {
    case 'bento':
      return (
        <Section aria-labelledby={headingId} className="w-full gap-6">
          <H2 id={headingId} className={`${display} my-0 border-t border-border pt-5 text-2xl font-semibold`}>{section.heading}</H2>
          <BentoGrid
            register={section.register}
            aria-labelledby={headingId}
            modules={section.modules.map((m) => ({
              ...m,
              content: (
                <>
                  {m.image ? (
                    <Photo image={photoSource(m.image)} alt={m.image.alt} className={`w-full bg-surface-sunken ${m.dominant ? 'aspect-[3/2] md:aspect-auto md:flex-1' : 'aspect-[3/2] md:aspect-auto md:min-h-24 md:flex-1'}`} sizes={`(min-width: 48rem) ${Math.round((m.span.cols / 12) * 100)}vw, 100vw`} />
                  ) : null}
                  <View className="gap-1 px-5 pt-4">
                    <Text className={`${display} text-lg font-semibold`}>{m.title}</Text>
                    {m.body ? <Text className={`${reading} text-base leading-relaxed text-text-muted`}>{m.body}</Text> : null}
                  </View>
                </>
              ),
            }))}
          />
        </Section>
      );
    case 'content':
      return (
        <Section aria-labelledby={section.heading ? headingId : undefined} className="max-w-content-measure gap-4">
          {section.heading ? <H2 id={headingId} className={`${display} my-0 text-2xl font-semibold`}>{section.heading}</H2> : null}
          {section.paragraphs.map((p, i) => (
            <P key={i} className={`${reading} my-0 text-lg leading-relaxed`}>{p}</P>
          ))}
        </Section>
      );
    case 'media':
      return (
        <View className="gap-3">
          {/* An editorial photograph below the hero: it reveals as it scrolls in (ImageReveal rests at once if it is already on screen). */}
          <ImageReveal className="aspect-[3/2] w-full bg-surface-sunken">
            <Photo image={photoSource(section.image)} alt={section.image.alt} className="h-full w-full" sizes="100vw" />
          </ImageReveal>
          {section.caption ? <Text className={`${reading} text-sm text-text-muted`}>{section.caption}</Text> : null}
        </View>
      );
    case 'cta':
      return (
        <Section aria-labelledby={headingId} className="max-w-content-measure gap-4 border-t border-border pt-8">
          <H2 id={headingId} className={`${display} my-0 text-2xl font-semibold`}>{section.heading}</H2>
          {section.body ? <P className={`${reading} my-0 text-lg leading-relaxed text-text-muted`}>{section.body}</P> : null}
          <Action href={section.action.href} label={section.action.label} />
        </Section>
      );
    case 'productRail':
      return (
        <Section aria-labelledby={headingId} className="w-full gap-6">
          <H2 id={headingId} className={`${display} my-0 border-t border-border pt-5 text-2xl font-semibold`}>{section.heading}</H2>
          <View className="-mx-4 snap-x flex-row gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
            {section.products.map((product) => (
              <Link key={product.handle} href={`/products/${product.handle}`}>
                <View className="group w-64 shrink-0 snap-start gap-3 md:w-72">
                  {product.image ? (
                    <SharedElementSource id={product.handle} className="w-full">
                      <Photo image={photoSource(product.image)} alt={product.image.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 48rem) 18rem, 16rem" />
                    </SharedElementSource>
                  ) : (
                    <View className="aspect-[4/5] w-full bg-surface-sunken" />
                  )}
                  <View className="gap-1">
                    <Text className={`${display} text-lg font-semibold leading-tight group-hover:underline`}>{product.title}</Text>
                    {product.collection ? <Text className={`${reading} text-sm text-text-muted`}>{product.collection}</Text> : null}
                  </View>
                </View>
              </Link>
            ))}
          </View>
        </Section>
      );
    case 'materialRail':
      // Outside Home there is no product rail to filter, so the materials are listed, not pickable.
      return (
        <Section aria-labelledby={headingId} className="w-full gap-4">
          <H2 id={headingId} className={`${display} my-0 border-t border-border pt-5 text-2xl font-semibold`}>{section.heading}</H2>
          {section.body ? <P className={`${reading} my-0 max-w-content-measure text-lg leading-relaxed text-text-muted`}>{section.body}</P> : null}
          <View className="flex-row flex-wrap gap-4">
            {section.materials.map((material) => (
              <View key={material.key} className="w-28 gap-2">
                {material.swatch ? <Photo image={photoSource(material.swatch)} alt="" className="aspect-[4/3] w-full bg-surface-sunken" sizes="112px" /> : <View className="aspect-[4/3] w-full bg-surface-sunken" />}
                <Text className={`${reading} text-sm`}>{material.name}</Text>
              </View>
            ))}
          </View>
        </Section>
      );
    case 'model':
      return (
        <Section aria-labelledby={section.heading ? headingId : undefined} className="w-full gap-4">
          {section.heading ? <H2 id={headingId} className={`${display} my-0 text-2xl font-semibold`}>{section.heading}</H2> : null}
          <ModelStage model={section.model} title={section.model.title} />
        </Section>
      );
  }
}

/** The sections of a page or a product's blocks, top to bottom. */
export function SectionList({ sections }: { sections: readonly PageSection[] }) {
  return (
    <>
      {sections.map((section) => (
        <SectionView key={section.key} section={section} />
      ))}
    </>
  );
}

/** A whole page: its hero, then its sections in the order the merchant set. */
export function PageSections({ page }: { page: PageView }) {
  return (
    <View className="w-full pb-24">
      {page.hero ? (
        <HeroView hero={page.hero} />
      ) : (
        <View className="px-4 pt-8 md:px-10">
          <H1 className={`${display} my-0 text-4xl font-bold md:text-5xl`}>{page.title}</H1>
        </View>
      )}
      <View className="w-full max-w-content-wide gap-16 self-center px-4 pt-12 md:px-10">
        <SectionList sections={page.sections} />
      </View>
    </View>
  );
}
