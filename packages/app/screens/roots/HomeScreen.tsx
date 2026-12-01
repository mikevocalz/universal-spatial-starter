'use client';

import { useState } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { H1, H2, P, Pressable, ScrollView, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { contentOrigin } from '../../content/origin';
import { PageSections, SectionList } from '../../content/PageSections';
import { photoSource } from '../../content/photo-source';
import { swatchImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { homeCopy } from '../../storefront/copy/home';
import { type MaterialId } from '../../storefront/materials';
import { formatMoney } from '../../storefront/money';
import { LoadFailed, PageSkeleton } from '../../content/states';
import { useLoad } from '../../content/use-load';
import { commerceClient } from '../../storefront/bag';
import { HomeBentoMotion, HomeEditorialMotion, HomeMaterialMotion } from './HomeMotion';
import { availableHomeMaterials, fetchHome, hasShowroomAction, homeOffer, matchesHomeMaterial, type HomeView } from './home-model';
import type { Load } from '../../content/load';

const action = 'min-h-12 justify-center self-start border border-border px-6 hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

function HomeLink({ href, label, featured = false }: { href: string; label: string; featured?: boolean }) {
  return (
    <Link href={href}>
      <View className={featured ? `${action} bg-cta hover:bg-cta/90` : action}>
        <Text className={`font-sans text-base font-semibold ${featured ? 'text-on-cta' : 'text-text'}`}>{label}</Text>
      </View>
    </Link>
  );
}

/** The selected Index direction, populated by the published storefront rather than the labs fixture. */
function MaterialIndex({ home }: { home: HomeView }) {
  const [selected, setSelected] = useState<MaterialId | null>(null);
  const web = Platform.OS === 'web';
  const featured = home.page.sections.find((section) => section.kind === 'productRail');
  const hero = home.page.hero;
  if (!featured || !hero) return <PageSections page={home.page} />;
  // The merchant's material rail block, when the page has one, names the
  // heading and may narrow the list; without it Home offers every material
  // the featured pieces come in, under the seed copy.
  const rail = home.page.sections.find((section) => section.kind === 'materialRail');
  const picked = rail?.materials.length ? new Set(rail.materials.map(({ key }) => key)) : null;
  const materials = availableHomeMaterials(featured.products.flatMap(({ handle }) => home.offers.get(handle) ?? []))
    .filter(({ id }) => !picked || picked.has(id));
  const materialsHeading = rail?.heading ?? homeCopy.materialsHeading;
  const active = materials.find((material) => material.id === selected);
  const cards = featured.products.filter(({ handle }) => matchesHomeMaterial(home.offers.get(handle), active?.id ?? null));
  const image = hero.impact !== 'low' && hero.image ? hero.image : null;
  const afterHero = home.page.sections.filter((section) => section.key !== featured.key && section.key !== rail?.key);
  const collection = web ? afterHero.find((section) => section.kind === 'bento' && section.register === 'B1') : undefined;

  return (
    <View className="w-full">
      {image ? (
        web ? (
          <HomeEditorialMotion className="aspect-[6/5] max-h-[34rem] w-full bg-surface-sunken sm:aspect-[21/9]">
            <Photo image={photoSource(image)} alt={image.alt} className="h-full w-full" sizes="100vw" priority />
          </HomeEditorialMotion>
        ) : <Photo image={photoSource(image)} alt={image.alt} className="aspect-[4/5] max-h-96 w-full bg-surface-sunken sm:aspect-[21/9] sm:max-h-none" sizes="100vw" priority />
      ) : null}
      <Section aria-labelledby="atelier-editorial-title" className={`relative z-10 mx-4 min-w-0 gap-6 border-t border-border bg-surface-raised px-4 pb-8 pt-6 md:mx-10 md:px-9 md:pt-9 ${image ? '-mt-16 sm:-mt-24' : 'mt-6'}`}>
        <View className={web ? 'min-w-0 gap-4 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:items-end md:gap-6' : 'gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10'}>
          <View className="min-w-0 gap-3">
            {materials.length ? <Text className="font-sans text-xs font-semibold uppercase tracking-widest text-accent">{materialsHeading}</Text> : null}
            <H1 id="atelier-editorial-title" className="my-0 max-w-[14ch] font-display text-4xl font-bold leading-none text-text md:text-5xl xl:text-7xl">{hero.heading}</H1>
          </View>
          <View className="min-w-0 max-w-content-narrow gap-3 lg:pb-1">
            {hero.body ? <P className="my-0 font-sans text-base leading-relaxed text-text-muted md:text-lg">{hero.body}</P> : null}
            {hero.action ? <HomeLink featured={web} href={hero.action.href} label={hero.action.label} /> : null}
          </View>
        </View>
        {materials.length ? (
          <ScrollView horizontal className="min-w-0 max-w-full" showsHorizontalScrollIndicator contentContainerClassName="gap-3" aria-label={materialsHeading}>
            {materials.map(({ id, name }) => (
              <Pressable key={id} role="button" aria-label={name} aria-pressed={active?.id === id}
                onPress={() => {
                  setSelected(active?.id === id ? null : id);
                  if (web) document.getElementById('atelier-featured-heading')?.scrollIntoView({ block: 'start' });
                }}
                className={`w-28 shrink-0 gap-2 border-2 p-1 focus-visible:outline-2 focus-visible:outline-focus ${active?.id === id ? 'border-accent bg-bg' : 'border-transparent hover:bg-surface-sunken'}`}>
                <Photo image={swatchImage(id)} alt="" className="aspect-[4/3] w-full bg-surface-sunken" sizes="112px" />
                <Text className={`font-sans text-sm text-text ${active?.id === id ? 'font-semibold' : ''}`}>{name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </Section>
      <View className="w-full max-w-content-wide gap-16 self-center px-4 pt-12 md:px-10">
        {collection ? (
          <HomeBentoMotion><SectionList sections={[collection]} /></HomeBentoMotion>
        ) : null}
        <Section aria-labelledby="atelier-featured-heading" className="gap-6">
          <View className="flex-row flex-wrap items-baseline justify-between gap-3 border-t border-border pt-5">
            <H2 id="atelier-featured-heading" aria-live="polite" className="my-0 font-display text-2xl font-semibold text-text">
              {active ? `${homeCopy.materialsShowing} ${active.name.toLowerCase()}` : featured.heading}
            </H2>
            {active ? <Pressable role="button" onPress={() => setSelected(null)} className="min-h-11 justify-center"><Text className="font-sans text-base text-accent underline">{homeCopy.materialsClear}</Text></Pressable> : null}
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
export function HomeScreen({ initial }: { initial?: Load<HomeView> } = {}) {
  const surface = Platform.OS === 'web' ? 'web' : 'app';
  // The web root passes the server's read (hero, pieces and prices in the
  // HTML); the app, and a web build that could not reach Payload, read here.
  const { load, retry } = useLoad(initial, () => fetchHome(contentOrigin(), surface, async (handle) => {
    const product = await (await commerceClient()).products.byHandle(handle);
    return product ? homeOffer(product, surface) : null;
  }));
  const home = load.state === 'ready' ? load.value : null;
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {home ? <MaterialIndex home={home} /> : null}
      {load.state === 'loading' ? <PageSkeleton /> : null}
      {load.state === 'error' ? <LoadFailed onRetry={retry} /> : null}
      <View className="w-full max-w-content-wide gap-4 self-center px-4 pb-24 pt-8 md:px-10">
        {load.state === 'missing' ? (
          <>
            <H1 className="my-0 font-display text-4xl font-bold text-text">Atelier</H1>
            <P className="my-0 font-sans text-base text-text-muted">The latest edit is not published yet.</P>
          </>
        ) : null}
        {home?.incompleteFeaturedProducts ? (
          <>
            <P accessibilityLiveRegion="polite" className="my-0 font-sans text-base text-text-muted">Some featured pieces couldn’t load.</P>
            <Pressable role="button" onPress={retry} className={action}>
              <Text className="font-sans text-base font-semibold text-text">Retry featured pieces</Text>
            </Pressable>
          </>
        ) : null}
        <View className="flex-row flex-wrap gap-3">
          <HomeLink href="/shop" label="Shop furniture" />
          {home && hasShowroomAction(home.page) ? null : <HomeLink href="/showroom" label="Visit the showroom" />}
        </View>
      </View>
    </StorefrontPage>
  );
}
