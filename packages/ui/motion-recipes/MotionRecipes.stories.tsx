import { Link as DomLink } from '../html/elements.web';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { productImage, swatchImage, heroImage, type ImageAsset, type StarterProduct, type StarterSwatch } from '@acme/assets/images';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import { Collapsible } from '../Collapsible';
import { Image } from '../Image';
import { Text } from '../Text';
import { Pressable, View } from '../tw';
import { useInstanceStore, useStore } from '../use-instance-store';
import { check, until } from '../story-assert';
import { BagCountAnchor, BagTravelLayer, AddToBagOrigin } from './BagTravel';
import { BentoReveal, BentoRevealItem } from './BentoReveal';
import { ImageReveal as ImageRevealRecipe } from './ImageReveal';
import { KineticDrawer } from './KineticDrawer.web';
import { ScrollHero } from './ScrollHero.web';
import { SharedElementSource, SharedElementTarget } from './SharedElement';
import { SmoothScrollArea } from './SmoothScroll.web';
import { motionRecipes, motionRecipesStore } from './store';
import { SwatchCrossfade as SwatchCrossfadeRecipe, useMaterialSwap } from './SwatchCrossfade';

/**
 * The Kinetrell motion recipes (docs/motion/GRAMMAR.md), on the ATELIER
 * starter photographs. Storybook renders the web adapters (GSAP, Lenis); the
 * native forks share each recipe's definition. Set the toolbar's Motion to
 * reduced, or the OS setting, and every recipe lands on its rest state.
 */
const meta = {
  title: 'Motion/Recipes',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const LEADS: readonly StarterProduct[] = ['arc-sofa', 'form-lounge-chair', 'terra-dining-table'];
const product = (slug: StarterProduct) => {
  const row = SEED_PRODUCTS.find((p) => p.slug === slug);
  if (!row) throw new Error(`${slug} is not in the seed catalog`);
  return row;
};
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const price = (cents: number) => `From ${usd.format(cents / 100)}`;
const photo = (slug: StarterProduct, view: 'packshot' | 'lifestyle') => productImage(slug, view);

/** Storybook is a web bundle: image imports are URLs, never Metro asset ids. */
function Photo({ asset, alt, sizes, className }: { asset: ImageAsset; alt: string; sizes: string; className: string }) {
  if (typeof asset.src === 'number') throw new Error('a Metro asset id reached the web story');
  return <Image src={asset.src} alt={alt} framed={false} placeholder="blur" blurDataURL={asset.placeholder} sizes={sizes} unoptimized className={className} />;
}

function Packshot({ slug, sizes }: { slug: StarterProduct; sizes: string }) {
  return <Photo asset={photo(slug, 'packshot')} alt={product(slug).title} sizes={sizes} className="h-full w-full" />;
}

function SharedElementDemo() {
  const store = useInstanceStore(() => ({ open: null as StarterProduct | null }));
  const open = useStore(store, (s) => s.open);
  if (open) {
    const row = product(open);
    return (
      <View className="gap-6 bg-bg p-6 md:flex-row">
        <SharedElementTarget id={open} className="aspect-[4/5] w-full max-w-md">
          <Packshot slug={open} sizes="448px" />
        </SharedElementTarget>
        <View className="max-w-sm gap-3">
          <Text variant="caption" tone="muted">{row.collection}</Text>
          <Text role="heading" aria-level={1} variant="heading">{row.title}</Text>
          <Text>{price(row.priceFromUSDCents)}</Text>
          <Text tone="muted">{row.designNote}</Text>
          <Pressable role="button" onPress={() => store.setState({ open: null })} className="mt-2 min-h-11 justify-center self-start border-2 border-border px-4">
            <Text>Back to the collection</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  return (
    <View role="list" className="flex-row flex-wrap gap-4 bg-bg p-6">
      {LEADS.map((slug) => (
        <Pressable
          key={slug}
          role="listitem"
          aria-label={product(slug).title}
          onPress={async () => {
            await motionRecipes.captureSharedElement(slug);
            store.setState({ open: slug });
          }}
          className="w-48 gap-2"
        >
          <SharedElementSource id={slug} className="aspect-[4/5] w-48">
            <Packshot slug={slug} sizes="192px" />
          </SharedElementSource>
          <Text>{product(slug).title}</Text>
          <Text variant="caption" tone="muted">{price(product(slug).priceFromUSDCents)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Press a card: its packshot flies to its place on the product page. */
export const SharedElementCardToPage: Story = { render: () => <SharedElementDemo /> };

const BENTO: readonly { slug: StarterProduct; span: string }[] = [
  { slug: 'arc-sofa', span: 'md:col-span-2 md:row-span-2' },
  { slug: 'form-lounge-chair', span: '' },
  { slug: 'terra-dining-table', span: '' },
  { slug: 'drift-daybed', span: '' },
  { slug: 'halo-floor-lamp', span: '' },
];

/** Five modules, one dominant, rising in reading order when the bento scrolls into view. */
export const StaggeredBento: Story = {
  render: () => (
    <View className="bg-bg p-6">
      <BentoReveal count={BENTO.length} className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {BENTO.map(({ slug, span }, index) => {
          const img = photo(slug, 'lifestyle');
          return (
            <BentoRevealItem key={slug} index={index} className={`min-h-56 ${span}`}>
              <View className="relative h-full min-h-56 overflow-hidden">
                <View className="absolute inset-0">
                  <Photo asset={img} alt="" sizes="(min-width: 768px) 66vw, 100vw" className="h-full w-full" />
                </View>
                <View className="absolute inset-x-0 bottom-0 gap-1 bg-bg/80 p-4">
                  <Text>{product(slug).title}</Text>
                  <Text variant="caption" tone="muted">{product(slug).collection}</Text>
                </View>
              </View>
            </BentoRevealItem>
          );
        })}
      </BentoReveal>
    </View>
  ),
};

/** The veil draws back off the lifestyle scene the first time it is on screen. */
export const ImageReveal: Story = {
  render: () => {
    const img = photo('drift-daybed', 'lifestyle');
    return (
      <View className="bg-bg p-6">
        <ImageRevealRecipe className="aspect-[3/2] w-full max-w-3xl">
          <Photo asset={img} alt="The Drift Daybed in a limewashed room" sizes="768px" className="h-full w-full" />
        </ImageRevealRecipe>
      </View>
    );
  },
};

const SOFA_SWATCHES: readonly { key: StarterSwatch; label: string }[] = [
  { key: 'ivory-boucle', label: 'Ivory bouclé' },
  { key: 'oatmeal-linen', label: 'Oatmeal linen' },
  { key: 'sage-wool', label: 'Sage wool' },
  { key: 'terracotta-velvet', label: 'Terracotta velvet' },
];

function SwatchDemo() {
  const store = useInstanceStore(() => ({ swatch: SOFA_SWATCHES[0]!.key as StarterSwatch }));
  const swatch = useStore(store, (s) => s.swatch);
  const material = useMaterialSwap(swatch);
  return (
    <View className="gap-4 bg-bg p-6">
      <SwatchCrossfadeRecipe
        swatchKey={swatch}
        className="aspect-square w-full max-w-sm"
        renderSwatch={(key) => {
          const img = swatchImage(key as StarterSwatch);
          return <Photo asset={img} alt="" sizes="384px" className="h-full w-full" />;
        }}
      />
      <View role="radiogroup" aria-label="Upholstery" className="flex-row flex-wrap gap-2">
        {SOFA_SWATCHES.map(({ key, label }) => (
          <Pressable
            key={key}
            role="radio"
            aria-checked={key === swatch}
            onPress={() => store.setState({ swatch: key })}
            className={`min-h-11 justify-center border-2 px-3 ${key === swatch ? 'border-accent' : 'border-border'}`}
          >
            <Text>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Text variant="caption" tone="muted" testID="material-swap">
        3D material: {material.from ? `${material.from} to ${material.to}` : material.to}
      </Text>
    </View>
  );
}

/** Choose an upholstery: the new swatch fades in over the old; the 3D hook reports the same swap. */
export const SwatchCrossfade: Story = { render: () => <SwatchDemo /> };

function BagDemo() {
  const count = useStore(motionRecipesStore, (s) => s.landings);
  const row = product('solace-swivel-chair');
  return (
    <View className="min-h-96 gap-6 bg-bg p-6">
      <View className="flex-row items-center justify-between border-b-2 border-border pb-3">
        <Text variant="heading">ATELIER</Text>
        <BagCountAnchor className="flex-row items-center gap-2">
          <Text aria-live="polite">Bag {count}</Text>
        </BagCountAnchor>
      </View>
      <View className="gap-2">
        <Text>{row.title}</Text>
        <Text tone="muted">{price(row.priceFromUSDCents)}</Text>
      </View>
      <AddToBagOrigin id="solace-add" className="self-start">
        <Pressable role="button" onPress={() => motionRecipes.launchToBag('solace-add')} className="min-h-11 justify-center bg-cta px-5">
          <Text className="text-on-cta">Add to bag</Text>
        </Pressable>
      </AddToBagOrigin>
      <BagTravelLayer />
    </View>
  );
}

/** Add to bag: a token travels from the button to the count, which bumps when it lands. */
export const AddToBagTravel: Story = {
  render: () => <BagDemo />,
  beforeEach: () => motionRecipes.reset(),
};

function DrawerDemo() {
  const store = useInstanceStore(() => ({ open: false }));
  const open = useStore(store, (s) => s.open);
  const close = () => store.setState({ open: false });
  return (
    <View className="min-h-96 bg-bg p-6">
      <Pressable role="button" aria-expanded={open} onPress={() => store.setState({ open: true })} className="min-h-11 justify-center self-start border-2 border-border px-4">
        <Text>Open the menu</Text>
      </Pressable>
      <KineticDrawer open={open} onClose={close} label="Shop" className="w-80 max-w-[85vw] gap-1 bg-surface p-6">
        {['Living', 'Dining', 'Bedroom', 'Office', 'Lighting', 'Outdoor'].map((room) => (
          <DomLink key={room} href={`#${room.toLowerCase()}`} onClick={close} className="block min-h-11 py-2 text-text">
            {room}
          </DomLink>
        ))}
      </KineticDrawer>
    </View>
  );
}

/** Web drawer from the left: Escape, the scrim or a link closes it, and focus returns to the opener. */
export const Drawer: Story = {
  render: () => <DrawerDemo />,
  /**
   * Browser check: the drawer is a modal `<dialog>`, focus moves in, Tab
   * wraps from the last link to the first, a close request (`cancel`, what
   * Escape fires) closes it after its exit and focus returns to the opener;
   * the scrim closes it too.
   */
  play: async ({ canvas, userEvent }) => {
    const opener = canvas.getByRole('button', { name: 'Open the menu' });
    await userEvent.click(opener);
    const drawer = await canvas.findByRole('dialog', { name: 'Shop' });
    check(drawer instanceof HTMLDialogElement, `expected <dialog>, got <${drawer.tagName.toLowerCase()}>`);
    check(drawer.matches(':modal'), 'drawer is not modal (showModal was not used)');
    await until(() => drawer.contains(document.activeElement), 'focus did not move into the drawer');
    const links = [...drawer.querySelectorAll<HTMLElement>('a[href]')];
    links[links.length - 1]!.focus();
    await userEvent.tab();
    check(document.activeElement === links[0], 'Tab from the last link did not wrap to the first');
    // Escape reaches the drawer as the `cancel` close request; synthetic key
    // events do not make the browser fire it, so the test dispatches it.
    drawer.dispatchEvent(new Event('cancel', { cancelable: true }));
    await until(() => !drawer.isConnected, 'cancel did not close and unmount the drawer', 3000);
    check(document.activeElement === opener, 'focus did not return to the opener');

    await userEvent.click(opener);
    const again = await canvas.findByRole('dialog', { name: 'Shop' });
    check(again instanceof HTMLDialogElement, 'the reopened drawer is not a <dialog>');
    const scrim = again.querySelector<HTMLElement>('[aria-hidden="true"]');
    check(scrim, 'no scrim');
    await userEvent.click(scrim);
    await until(() => !again.isConnected, 'the scrim did not close the drawer', 3000);
  },
};

const SPEC = [
  { label: 'Dimensions', body: 'W 2900 mm, D 1300 mm, H 700 mm. Seat height 420 mm.' },
  { label: 'Materials', body: 'Ivory bouclé, oatmeal linen, sage wool, charcoal felt or terracotta velvet over a solid-oak plinth.' },
  { label: 'Delivery', body: 'Made to order in eight to ten weeks. White-glove delivery places it in the room and takes the packaging away.' },
] as const;

function PanelsDemo() {
  const store = useInstanceStore(() => ({ open: { Dimensions: true } as Record<string, boolean> }));
  const open = useStore(store, (s) => s.open);
  return (
    <View className="max-w-xl gap-3 bg-bg p-6">
      {SPEC.map(({ label, body }) => (
        <Collapsible key={label} label={label} isOpen={!!open[label]} onOpenChange={(next) => store.setState({ open: { ...open, [label]: next } })}>
          <Text tone="muted">{body}</Text>
        </Collapsible>
      ))}
    </View>
  );
}

/** Product detail panels. The open one starts open; the others open to their content height. */
export const ExpandablePanels: Story = { render: () => <PanelsDemo /> };

function HeroDemo() {
  const hero = heroImage('home-hero');
  return (
    <SmoothScrollArea label="Home" className="h-screen bg-bg" contentClassName="flex flex-col">
      <ScrollHero
        className="min-h-[80vh] overflow-hidden"
        copyClassName="flex min-h-[80vh] flex-col justify-end gap-3 p-8"
        media={
          <>
            <Photo asset={hero} alt="" sizes="100vw" className="h-full w-full" />
            <View className="absolute inset-0 bg-ink-950/35" />
          </>
        }
      >
        <Text role="heading" aria-level={1} variant="display" className="text-ink-50">Rooms that settle in the late light.</Text>
        <DomLink href="#collections" className="self-start text-ink-50 underline">See the collections</DomLink>
      </ScrollHero>
      <View nativeID="collections" className="gap-4 p-8">
        <Text role="heading" aria-level={2} variant="heading">Collections</Text>
        <View role="region" aria-label="Collection list" tabIndex={0} testID="nested-scroll" className="h-48 overflow-y-auto border-2 border-border p-4">
          {['Soft Forms', 'Walnut Line', 'Travertine Studio', 'Dining Collection', 'Brass Lighting', 'Terrace'].map((name) => (
            <Text key={name} className="min-h-16">{name}</Text>
          ))}
        </View>
        {LEADS.map((slug) => (
          <Text key={slug} tone="muted" className="min-h-64">{product(slug).designNote}</Text>
        ))}
      </View>
    </SmoothScrollArea>
  );
}

/**
 * The home hero scrubbed by scroll, inside the Lenis scroll area. The page
 * below has an anchor target and a nested scroller, for the keyboard,
 * anchor and nested-scroll checks in docs/evidence/W1/MOTION-A11Y.md.
 */
export const ScrollDrivenHero: Story = { render: () => <HeroDemo /> };
