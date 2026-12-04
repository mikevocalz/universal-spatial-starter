'use client';

import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { ScrollView } from '@acme/ui/scroll-view';
import { Button } from '@acme/ui/Button';
import { Card } from '@acme/ui/Card';
import { LinkButton } from '@acme/ui/LinkButton';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { StorefrontPage } from '../StorefrontPage';
import { contentOrigin } from '../../content/origin';
import { PageSections, SectionList } from '../../content/PageSections';
import { photoSource } from '../../content/photo-source';
import { swatchImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { homeCopy } from '../../storefront/copy/home';
import { type MaterialId } from '../../storefront/materials';
import { formatMoney } from '../../storefront/money';
import { productDetail } from '../../storefront/product-detail';
import { LoadFailed } from '../../content/load-failed';
import { PageSkeleton } from '../../content/states';
import { useLoad } from '../../content/use-load';
import { commerceClient } from '../../storefront/bag';
import { HomeBentoMotion, HomeEditorialMotion, HomeMaterialMotion } from './HomeMotion';
import { availableHomeMaterials, fetchHome, matchesHomeMaterial, type HomeView } from './home-model';
import { LINK_TEXT, SWATCH_CHIP } from '@acme/ui/control-look';


/** The selected Index direction, populated by the published storefront rather than the labs fixture. */
function MaterialIndex({ home }: { home: HomeView }) {
  const picker = useInstanceStore<{ selected: MaterialId | null }>(() => ({ selected: null }));
  const selected = useStore(picker, (s) => s.selected);
  const setSelected = (next: MaterialId | null) => picker.setState({ selected: next });
  const web = Platform.OS === 'web';
  const featured = home.page.sections.find((section) => section.kind === 'productRail');
  const hero = home.page.hero;
  if (!featured || !hero) return <PageSections page={home.page} />;
  const materials = availableHomeMaterials(featured.products.flatMap(({ handle }) => home.offers.get(handle) ?? []));
  const active = materials.find((material) => material.id === selected);
  const cards = featured.products.filter(({ handle }) => matchesHomeMaterial(home.offers.get(handle), active?.id ?? null));
  const image = hero.impact !== 'low' && hero.image ? hero.image : null;
  const afterHero = home.page.sections.filter((section) => section.key !== featured.key);
  const collection = web ? afterHero.find((section) => section.kind === 'bento' && section.register === 'B1') : undefined;

  const rail = materials.length ? (
    <ScrollView horizontal className="min-w-0 max-w-full" showsHorizontalScrollIndicator={false} contentContainerClassName="gap-3" aria-label={homeCopy.materialsHeading}>
      {materials.map(({ id, name }) => (
        <Pressable key={id} role="button" aria-label={name} aria-pressed={active?.id === id}
          onPress={() => {
            setSelected(active?.id === id ? null : id);
            if (web) document.getElementById('atelier-featured-heading')?.scrollIntoView({ block: 'start' });
          }}
          className={`w-28 ${SWATCH_CHIP.base} ${active?.id === id ? SWATCH_CHIP.selected : SWATCH_CHIP.rest}`}>
          <Photo image={swatchImage(id)} alt="" className={`aspect-square ${SWATCH_CHIP.photo}`} sizes="112px" />
          <Text className={`${SWATCH_CHIP.label} ${active?.id === id ? 'font-semibold' : ''}`}>{name}</Text>
        </Pressable>
      ))}
    </ScrollView>
  ) : null;

  // Three planes on the first screen: the headline set large on the paper
  // ground, the room photograph, and the material tray floating across the
  // photograph's lower edge, so the cloth is the first thing a shopper touches.
  return (
    <View className="w-full">
      <Section aria-labelledby="atelier-editorial-title" className="w-full max-w-content-wide gap-6 self-center px-4 pt-8 md:px-10 md:pt-14 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
        <H1 id="atelier-editorial-title" className="my-0 max-w-[11ch] font-display text-5xl font-bold leading-[0.95] tracking-tight text-text md:text-7xl xl:text-8xl">{hero.heading}</H1>
        <View className="min-w-0 max-w-content-narrow gap-4 lg:pb-2">
          {hero.body ? <P className="my-0 font-sans text-base leading-relaxed text-text-muted md:text-lg">{hero.body}</P> : null}
          {hero.action ? <LinkButton variant={web ? 'solid' : 'outline'} href={hero.action.href} title={hero.action.href === '/products/arc-sofa' && hero.action.label === homeCopy.previousSeedHeroAction ? homeCopy.heroAction : hero.action.label} /> : null}
        </View>
      </Section>
      {image ? (
        <View className="mt-8 w-full max-w-content-wide self-center px-4 md:mt-12 md:px-10">
          {web ? (
            <HomeEditorialMotion className="aspect-[4/5] w-full sm:aspect-[16/9]">
              <Photo image={photoSource(image)} alt={image.alt} className="h-full w-full bg-surface-sunken" sizes="(min-width: 96rem) 92rem, 100vw" priority />
            </HomeEditorialMotion>
          ) : <Photo image={photoSource(image)} alt={image.alt} className="aspect-[4/5] w-full bg-surface-sunken sm:aspect-[16/9]" sizes="100vw" priority />}
        </View>
      ) : null}
      {rail ? (
        <Section aria-label={homeCopy.materialsHeading} className={`relative z-10 w-full max-w-content-wide self-center px-6 md:px-16 ${image ? '-mt-24 md:-mt-28' : 'mt-6'}`}>
          <Card padded={false} className="min-w-0 gap-3 bg-surface-sunken px-3 pb-3 pt-4 md:px-4">
            <Text className="px-1 font-sans text-sm font-semibold text-text">{homeCopy.materialsHeading}</Text>
            {rail}
          </Card>
        </Section>
      ) : null}
      <View className="w-full max-w-content-wide gap-16 self-center px-4 pt-12 md:px-10">
        {collection ? (
          <HomeBentoMotion><SectionList sections={[collection]} /></HomeBentoMotion>
        ) : null}
        <Section aria-labelledby="atelier-featured-heading" className="gap-6">
          <View className="flex-row flex-wrap items-baseline justify-between gap-3 border-t border-border pt-5">
            <H2 id="atelier-featured-heading" aria-live="polite" className="my-0 font-display text-2xl font-semibold text-text">
              {active ? `${homeCopy.materialsShowing} ${active.name.toLowerCase()}` : featured.heading}
            </H2>
            {active ? <Pressable role="button" onPress={() => setSelected(null)} className="min-h-11 justify-center"><Text className={`font-sans text-base ${LINK_TEXT}`}>{homeCopy.materialsClear}</Text></Pressable> : null}
          </View>
          <HomeMaterialMotion selection={active?.id ?? null}>
            <View className="gap-y-8 sm:-mx-3 sm:flex-row sm:flex-wrap">
              {cards.map((product) => {
                const price = home.offers.get(product.handle)?.priceFrom;
                return (
                  <View key={product.handle} className="sm:w-1/2 sm:px-3 xl:w-1/3">
                    <Link href={`/products/${encodeURIComponent(product.handle)}`}>
                      <View className="group gap-3">
                        {product.image ? <Photo image={photoSource(product.image)} alt={product.image.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 80rem) 30vw, (min-width: 40rem) 48vw, 100vw" /> : null}
                        <Text className="font-display text-xl font-semibold leading-tight text-text group-hover:underline">{product.title}</Text>
                        <View className="flex-row flex-wrap justify-between gap-2">
                          <Text className="font-sans text-sm text-text-muted">{product.collection}</Text>
                          {price ? <Text className="font-sans text-sm tabular-nums text-text">{homeCopy.fromPrefix} {formatMoney(price)}</Text> : null}
                        </View>
                      </View>
                    </Link>
                  </View>
                );
              })}
            </View>
          </HomeMaterialMotion>
        </Section>
        {afterHero.filter((section) => section.key !== collection?.key).map((section) => (
          section.kind === 'bento' && section.register === 'B1'
            ? <HomeBentoMotion key={section.key}><SectionList sections={[section]} /></HomeBentoMotion>
            : <SectionList key={section.key} sections={[section]} />
        ))}
      </View>
    </View>
  );
}

/** The Atelier storefront's editorial landing page, not the Showcase or the Shop catalog. */
export function HomeScreen() {
  const { load, retry } = useLoad(undefined, () => fetchHome(
    contentOrigin(),
    Platform.OS === 'web' ? 'web' : 'app',
    async (handle) => {
      const product = await (await commerceClient()).products.byHandle(handle);
      if (!product) return null;
      const detail = productDetail(product, Platform.OS === 'web' ? 'web' : 'app');
      return {
        handle: product.handle,
        materialValues: detail.variants.flatMap(({ options }) => Object.values(options)),
        priceFrom: detail.priceFrom,
      };
    },
  ));
  const home = load.state === 'ready' ? load.value : null;
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {home ? <MaterialIndex home={home} /> : null}
      {load.state === 'loading' ? <PageSkeleton /> : null}
      {load.state === 'error' ? <LoadFailed onRetry={retry} /> : null}
      <View className="w-full max-w-content-wide gap-4 self-center px-4 pb-24 pt-8 md:px-10">
        {load.state === 'missing' ? (
          <>
            <H1 className="my-0 font-display text-4xl font-bold text-text">{homeCopy.missingHeading}</H1>
            <P className="my-0 font-sans text-base text-text-muted">{homeCopy.missingBody}</P>
          </>
        ) : null}
        {home?.incompleteFeaturedProducts ? (
          <>
            <P accessibilityLiveRegion="polite" className="my-0 font-sans text-base text-text-muted">{homeCopy.featuredFailed}</P>
            <Button variant="outline" title={homeCopy.featuredRetry} onPress={retry} className="self-start" />
          </>
        ) : null}
        {/* The exits stand in for the page only when it is missing or failed; a loaded Home has its own actions. */}
        {home ? null : (
          <View className="flex-row flex-wrap gap-3">
            <LinkButton variant="outline" href="/shop" title={homeCopy.shopAction} />
            <LinkButton variant="outline" href="/showroom" title={homeCopy.showroomAction} />
          </View>
        )}
      </View>
    </StorefrontPage>
  );
}
