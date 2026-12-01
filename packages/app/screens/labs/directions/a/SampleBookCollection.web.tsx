'use client';
import { Link } from 'solito/link';
import { Photo } from '@acme/ui/Photo';
import { useInstanceStore, useStore } from '@acme/ui';
import { SwatchCrossfade } from '@acme/ui/motion-recipes';
import { H1, H2, Main, Pressable, Section, Text, View } from '@acme/ui/tw';
import { sampleBookCollection as copy } from '../../../../storefront/copy/sample-book';
import { formatDimensions } from '../../../../storefront/dimensions';
import { MATERIALS, type MaterialId } from '../../../../storefront/materials';
import type { PieceCard } from './model';
import { SampleBento, type SampleBentoModule } from './SampleBento.web';
import { ClothChips, SpecPrice, cropped, display, links, photoOf, reading, swatchOf, wide } from './parts.web';

export interface CollectionView {
  readonly name: string;
  readonly slug: string;
  readonly note: string;
  readonly noteAlt: string;
  readonly pieces: readonly PieceCard[];
}

/** Cloths across the collection, most used first: the order the filter offers them. */
export function clothsOf(pieces: readonly PieceCard[]): MaterialId[] {
  const count = new Map<MaterialId, number>();
  for (const p of pieces) for (const c of p.cloths) count.set(c, (count.get(c) ?? 0) + 1);
  return MATERIALS.map((m) => m.id).filter((id) => count.has(id)).sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0));
}

function b2Modules(view: CollectionView, cloths: readonly MaterialId[]): SampleBentoModule[] | null {
  const [lead, second, third] = view.pieces;
  const cloth = cloths[0];
  const otherCloth = cloths[1] ?? cloths[0];
  if (!lead?.room || !second || !third || !cloth || !otherCloth) return null;
  const fill = 'h-full w-full bg-surface-sunken';
  const name = (id: MaterialId) => MATERIALS.find((m) => m.id === id)?.name ?? id;
  const answerFor = (id: MaterialId) => view.pieces.find((p) => p.photographedIn === id) ?? lead;
  const m = copy.modules;
  return [
    { id: 'note', dominant: true, span: { cols: 8, rows: 2 }, compactOrder: 1, compactAspect: 'aspect-[4/5]', title: view.name, body: view.note, action: { label: m.room(lead.title).action, href: links.product(lead.handle) }, media: <Photo image={photoOf(lead.room)} alt={view.noteAlt} className={fill} sizes="(min-width: 48rem) 66vw, 100vw" priority /> },
    { id: 'cloth', span: { cols: 4, rows: 1 }, compactOrder: 2, compactAspect: 'aspect-[3/2]', title: m.cloth(name(cloth)).title, action: { label: m.packshot(answerFor(cloth).title).action, href: links.product(answerFor(cloth).handle) }, media: <Photo image={swatchOf(cloth)} alt="" className={fill} sizes="(min-width: 48rem) 33vw, 100vw" /> },
    { id: 'second', span: { cols: 4, rows: 1 }, compactOrder: 3, compactAspect: 'aspect-[4/5]', title: m.packshot(second.title).title, action: { label: m.packshot(second.title).action, href: links.product(second.handle) }, media: second.packshot ? <Photo image={photoOf(second.packshot)} alt={second.packshot.alt || second.title} className={fill} sizes="(min-width: 48rem) 33vw, 100vw" /> : null },
    { id: 'third', span: { cols: 8, rows: 1 }, compactOrder: 5, compactAspect: 'aspect-[3/2]', title: m.room(third.title).title, action: { label: m.room(third.title).action, href: links.product(third.handle) }, media: third.room ? <Photo image={photoOf(third.room)} alt={third.room.alt || third.title} className={fill} sizes="(min-width: 48rem) 66vw, 100vw" /> : third.packshot ? <Photo image={photoOf(third.packshot)} alt={third.title} className={fill} sizes="66vw" /> : null },
    { id: 'other-cloth', span: { cols: 4, rows: 1 }, compactOrder: 4, compactAspect: 'aspect-[2/1]', title: m.cloth(name(otherCloth)).title, action: { label: m.packshot(answerFor(otherCloth).title).action, href: links.product(answerFor(otherCloth).handle) }, media: <Photo image={swatchOf(otherCloth)} alt="" className={fill} sizes="(min-width: 48rem) 33vw, 100vw" /> },
  ];
}

/** Poster size by the longest word, so every collection name sets as large as the page allows without losing a letter. */
function posterSize(name: string) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  return longest <= 5 ? 'text-[15vw]' : longest <= 7 ? 'text-[11vw]' : longest <= 10 ? 'text-[7.8vw]' : 'text-[6.4vw]';
}

export function SampleBookCollection({ view }: { view: CollectionView }) {
  const cloths = clothsOf(view.pieces);
  const store = useInstanceStore<{ cloth: MaterialId | null }>(() => ({ cloth: null }));
  const cloth = useStore(store, (s) => s.cloth);
  const shown = cloth ? view.pieces.filter((p) => p.cloths.includes(cloth)) : view.pieces;
  const modules = b2Modules(view, cloths);
  const clothName = MATERIALS.find((m) => m.id === cloth)?.name ?? '';
  return (
    <Main className="w-full">
      <View className="w-full overflow-hidden px-4 pt-6 md:px-8">
        <View className="flex-row items-baseline justify-between gap-4">
          <Text className={`font-mono text-sm text-text-muted`}>{copy.pieceCount(view.pieces.length)}</Text>
          <Text className={`font-mono text-sm text-text-muted`}>{copy.materialCount(cloths.length)}</Text>
        </View>
        {/* The name at poster scale, one word a line; the bento's lead photograph crosses the foot of the last line. */}
        <H1 {...cropped} className={`${display} -ml-[0.04em] my-0 break-normal ${posterSize(view.name)} font-black leading-[0.8]`}>{view.name}</H1>
      </View>

      {modules ? (
        <View className="relative z-10 -mt-[3vw] w-full px-4 md:px-8">
          <H2 id="a-b2" className="sr-only">{copy.bentoHeading(view.name)}</H2>
          <SampleBento register="B2" labelledBy="a-b2" modules={modules} />
        </View>
      ) : null}

      <Section aria-labelledby="a-catalogue" className="w-full gap-6 px-4 pb-24 pt-20 md:px-8">
        <View className="gap-4 md:flex-row md:items-end md:justify-between">
          <H2 id="a-catalogue" aria-live="polite" className={`${display} my-0 text-3xl font-black leading-none md:text-5xl`}>
            {cloth ? copy.showing(shown.length, clothName) : copy.catalogueHeading}
          </H2>
          <View role="radiogroup" aria-label={copy.filterLabel} className="-mx-4 flex-row gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
            <Pressable role="radio" aria-checked={cloth === null} onPress={() => store.setState({ cloth: null })} className={`min-h-12 shrink-0 justify-center border px-4 focus-visible:outline-2 focus-visible:outline-focus ${cloth === null ? 'border-text bg-surface-raised' : 'border-border'}`}>
              <Text className={`${reading} text-sm ${cloth === null ? 'font-bold' : ''}`}>{copy.filterAll}</Text>
            </Pressable>
            {cloths.map((id) => {
              const on = cloth === id;
              return (
                <Pressable key={id} role="radio" aria-checked={on} aria-label={MATERIALS.find((m) => m.id === id)?.name} onPress={() => store.setState({ cloth: on ? null : id })} className={`size-12 shrink-0 overflow-hidden border-2 focus-visible:outline-2 focus-visible:outline-focus ${on ? 'border-text' : 'border-transparent'}`}>
                  <Photo image={swatchOf(id)} alt="" className="h-full w-full" sizes="48px" />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* The chosen cloth as a band across the catalogue: SwatchCrossfade turns it with the filter. */}
        {cloth ? <SwatchCrossfade swatchKey={cloth} className="h-24 w-full md:h-32" renderSwatch={(key) => <Photo image={swatchOf(key as MaterialId)} alt="" className="h-full w-full" sizes="100vw" />} /> : null}

        <View className="-mx-2 flex-row flex-wrap gap-y-10">
          {shown.map((p) => (
            <View key={p.handle} className="w-1/2 px-2 md:w-1/3 xl:w-1/4">
              <Link href={links.product(p.handle)}>
                <View className="group gap-3">
                  <View className="aspect-[4/5] w-full">{p.packshot ? <Photo image={photoOf(p.packshot)} alt={p.packshot.alt || p.title} className="h-full w-full bg-surface-sunken" sizes="(min-width: 80rem) 24vw, (min-width: 48rem) 32vw, 48vw" /> : null}</View>
                  <View className="gap-1.5">
                    <Text className={`${wide} text-base font-bold leading-tight group-hover:underline md:text-lg`}>{p.title}</Text>
                    {p.dimensionsMm ? <Text className={`font-mono text-xs text-text-muted`}>{formatDimensions(p.dimensionsMm)}</Text> : null}
                    <View className="flex-row items-center justify-between gap-2">
                      <ClothChips cloths={p.cloths} />
                      <SpecPrice money={p.price} from className="text-sm" />
                    </View>
                  </View>
                </View>
              </Link>
            </View>
          ))}
        </View>
      </Section>
    </Main>
  );
}
