import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CardSliderImageAspect, CardSliderImageFrame, CardSliderImageItemData } from './cards/card-slider.types';
import { CardSlider, type CardSliderProps } from './cards/CardSlider';
import { CardSliderImageItem } from './cards/slider-items/CardSliderImageItem';
import { PRESETS, type Preset } from './preset/presets';
import { Heading } from './html';
import { Text } from './Text';
import { View } from './tw';
import { productImage, type StarterProduct } from '@acme/assets/images';

// The bundled catalog photographs (@acme/assets/images, one shoot, rows in
// docs/SOURCE_PROVENANCE.md), so the slides need no network.
const SAMPLES: readonly { title: string; subtitle: string; meta: string; slug: StarterProduct }[] = [
  { title: 'Arc sofa', subtitle: 'Ivory bouclé', meta: '3 seats', slug: 'arc-sofa' },
  { title: 'Form lounge chair', subtitle: 'Cognac leather', meta: 'In stock', slug: 'form-lounge-chair' },
  { title: 'Solace swivel chair', subtitle: 'Sage wool', meta: 'Swivels 360°', slug: 'solace-swivel-chair' },
  { title: 'Terra dining table', subtitle: 'Travertine top', meta: 'Seats 6', slug: 'terra-dining-table' },
  { title: 'Drift daybed', subtitle: 'Oatmeal linen', meta: 'In stock', slug: 'drift-daybed' },
  { title: 'Halo floor lamp', subtitle: 'Brushed brass', meta: 'Dimmable', slug: 'halo-floor-lamp' },
];
const ITEMS: CardSliderImageItemData[] = SAMPLES.map(({ title, subtitle, meta, slug }, i) => {
  const photo = productImage(slug, 'lifestyle');
  return {
    id: `sample-${i + 1}`,
    image: { source: photo.src as CardSliderImageItemData['image']['source'], alt: `${title} in a furnished room`, blurDataURL: photo.placeholder },
    title,
    subtitle,
    meta,
    preset: PRESETS[i % PRESETS.length]!,
  };
});

/** Every sample, the given preset's first, so each demo opens on its own tone. */
const from = (d: Preset) => [...ITEMS.filter((it) => it.preset === d), ...ITEMS.filter((it) => it.preset !== d)];

/**
 * One image slide per sample. The first `eager` slides load at once (they are
 * on screen at first paint); the rest load lazily as they near the viewport.
 */
const slides = (frame: CardSliderImageFrame, aspect: CardSliderImageAspect = 'classic', eager = 1, items = ITEMS) =>
  items.map((it, i) => (
    <CardSliderImageItem key={it.id} {...it} frame={frame} aspect={aspect} priority={i < eager} />
  ));

const meta = {
  title: 'Cards/Card slider',
  component: CardSlider,
  parameters: {
    a11y: { test: 'error' },
    layout: 'fullscreen',
    docs: { description: { component: 'CardSlider, the port of NeonBlade card-slider (Card Slider). Slides here are CardSliderImageItem: bundled catalog photographs in a notch, corner-cut or beam frame with a solid title band in the preset tone. CardSlider itself takes any children.' } },
  },
  args: {
    label: 'Samples',
    visibleCount: { sm: 1, md: 2, xl: 3 },
    gap: 16,
    showButtons: true,
    buttonPosition: 'sides',
    buttonVisibility: 'always',
    showProgress: true,
    progressStyle: 'bar',
    progressPosition: 'inset',
    loop: false,
    autoPlay: false,
    autoPlayInterval: 3000,
    enableSwipe: true,
    swipeThreshold: 50,
    showEdgeFades: false,
    showCornerAccents: false,
    cornerAccentStyle: 'frame',
    scanLines: false,
    preset: 'amber',
    children: null,
  },
  argTypes: {
    preset: { control: 'inline-radio', options: PRESETS },
    tone: { control: 'select', options: [undefined, 'orange', 'royal', 'carolina', 'leaf', 'apple', 'brick'] },
    progressStyle: { control: 'inline-radio', options: ['bar', 'dots', 'counter'] },
    progressPosition: { control: 'inline-radio', options: ['inset', 'below-content'] },
    buttonPosition: { control: 'inline-radio', options: ['sides', 'bottom'] },
    buttonVisibility: { control: 'inline-radio', options: ['always', 'hover'] },
    cornerAccentStyle: { control: 'inline-radio', options: ['frame', 'plus'] },
    prevButtonCorner: { control: 'inline-radio', options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'] },
    nextButtonCorner: { control: 'inline-radio', options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'] },
    gap: { control: { type: 'range', min: 0, max: 48, step: 4 } },
    autoPlayInterval: { control: { type: 'range', min: 1000, max: 8000, step: 500 } },
    edgeFadeColor: { control: 'color' },
    children: { control: false },
  },
} satisfies Meta<typeof CardSlider>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every prop as a control. One card on phones, two from md, three from xl. */
export const Playground: Story = {
  name: 'Card Slider (NeonBlade: Card Slider)',
  render: (args: CardSliderProps) => (
    <View className="scheme-dark min-h-screen bg-ink-950 px-4 py-8 md:px-10">
      <CardSlider {...args}>{slides('notch', 'classic', 3)}</CardSlider>
    </View>
  ),
};

function Demo({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-3">
      <Heading level={2} className="my-0 font-display text-lg text-ink-50">{title}</Heading>
      {children}
    </View>
  );
}

/**
 * NeonBlade's four demos: single card with side buttons;
 * responsive 1 to 3 with dots, bottom buttons and frame corners; two up with
 * the counter, hover buttons and plus corners; autoplay with scan lines.
 */
export const NeonBladeDemos: Story = {
  name: 'NeonBlade demos',
  render: () => (
    <View className="scheme-dark min-h-screen gap-12 bg-ink-950 px-4 py-8 md:px-10">
      <Demo title="One card, bar progress, side buttons">
        <CardSlider label="Samples, royal tone first" preset="cobalt" visibleCount={1} progressStyle="bar" buttonPosition="sides">
          {slides('cornerCut', 'wide', 1, from('cobalt'))}
        </CardSlider>
      </Demo>
      <Demo title="One, two, then three across, dots, bottom buttons, frame corners">
        <CardSlider
          label="Samples, orange tone first"
          preset="amber"
          visibleCount={{ sm: 1, md: 2, lg: 3 }}
          progressStyle="dots"
          buttonPosition="bottom"
          showCornerAccents
          cornerAccentStyle="frame"
        >
          {slides('notch', 'classic', 3, from('amber'))}
        </CardSlider>
      </Demo>
      <Demo title="Two across (one on phones), counter, buttons on hover, plus corners">
        <CardSlider
          label="Samples, brick tone first"
          preset="clay"
          visibleCount={{ sm: 1, md: 2 }}
          progressStyle="counter"
          buttonVisibility="hover"
          showCornerAccents
          cornerAccentStyle="plus"
          showEdgeFades
          loop
        >
          {slides('notch', 'classic', 2, from('clay'))}
        </CardSlider>
      </Demo>
      <Demo title="Autoplay with a pause control, scan lines">
        <Text className="text-silver-400">Holds while hovered or focused. Starts paused when reduced motion is on.</Text>
        <CardSlider
          label="Samples, carolina tone first"
          preset="azure"
          visibleCount={{ sm: 1, md: 2 }}
          autoPlay
          autoPlayInterval={2500}
          loop
          scanLines
          showEdgeFades
        >
          {slides('beam', 'classic', 2, from('azure'))}
        </CardSlider>
      </Demo>
    </View>
  ),
};

/** The three progress styles, one preset each. */
export const ProgressStyles: Story = {
  render: () => (
    <View className="scheme-dark min-h-screen gap-12 bg-ink-950 px-4 py-8 md:px-10">
      <CardSlider label="Samples, royal tone first" preset="cobalt" visibleCount={{ sm: 1, md: 2 }} progressStyle="bar" buttonPosition="bottom">{slides('cornerCut', 'classic', 2, from('cobalt'))}</CardSlider>
      <CardSlider label="Samples, brick tone first" preset="clay" visibleCount={{ sm: 1, md: 3 }} progressStyle="dots" buttonPosition="bottom" loop>{slides('notch', 'tall', 3, from('clay'))}</CardSlider>
      <CardSlider label="Samples, carolina tone first" preset="azure" visibleCount={{ sm: 1, md: 2 }} progressStyle="counter" buttonPosition="bottom">{slides('beam', 'classic', 2, from('azure'))}</CardSlider>
    </View>
  ),
};

const onboardingPanels = [
  ['Welcome', 'Explore one screen at a time and find what is waiting.'],
  ['Choose your path', 'Each section has its own places, people and stories.'],
  ['Get started', 'You are ready to begin.'],
] as const;

/** Welcome-style panels keep dots and arrows below the slide content. */
export const OnboardingPanels: Story = {
  render: () => (
    <View className="min-h-screen bg-bg px-4 py-8 md:px-10">
      <CardSlider
        label="Welcome panels"
        visibleCount={1}
        progressStyle="dots"
        progressPosition="below-content"
        buttonPosition="bottom"
        tone="royal"
      >
        {onboardingPanels.map(([title, body]) => (
          <View key={title} className="min-h-64 justify-end gap-3 rounded-media border-2 border-border bg-surface-raised p-6">
            <Heading level={2} className="font-display text-type-title text-text">{title}</Heading>
            <Text className="text-type-body text-text">{body}</Text>
          </View>
        ))}
      </CardSlider>
    </View>
  ),
};

/** States: populated at one and several across, and a single slide (no buttons needed). A slider is a container, so it has no empty, loading or error state of its own; slides show their blurred placeholder while the photo loads. */
export const States: Story = {
  render: () => (
    <View className="scheme-dark min-h-screen gap-12 bg-ink-950 px-4 py-8 md:px-10">
      <CardSlider label="Lifestyle photographs" preset="amber" visibleCount={{ sm: 1, md: 2, xl: 3 }} progressStyle="dots" buttonPosition="bottom">{slides('notch', 'classic', 3)}</CardSlider>
      <CardSlider label="One photograph" preset="amber" visibleCount={1}>{slides('cornerCut', 'wide', 1, ITEMS.slice(0, 1))}</CardSlider>
    </View>
  ),
};
