import type { Meta, StoryObj } from '@storybook/react-vite';
import { semantic } from '@acme/theme';
import { productImage } from '@acme/assets/images';
import { Card, type CardVariant } from './Card';
import { Photo } from './Photo';
import { Text } from './Text';
import { View } from './tw';
import { PRESETS, PRESET_NAME } from './preset/presets';

const meta = { title: 'UI/Card', component: Card } satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;

const SettingsBody = () => (
  <>
    <View className="gap-1">
      <Text variant="heading">Preferences</Text>
      <Text variant="caption" tone="muted">Notifications and visibility.</Text>
    </View>
    <Text>Cards hold whatever a screen drops in: headings, rows, controls.</Text>
  </>
);

/** No props: the night facade in the preset tone (Amber orange) at the media radius, glow off. */
export const Elevated: Story = {
  args: { className: 'gap-4' },
  argTypes: {
    preset: { control: 'inline-radio', options: PRESETS },
    elevation: { control: 'inline-radio', options: ['flat', 'card', 'raised'] },
    glow: { control: 'boolean' },
    padded: { control: 'boolean' },
  },
  render: (args) => (
    <View className="max-w-md">
      <Card {...args}><SettingsBody /></Card>
    </View>
  ),
};
/** elevation="flat" drops the depth plate. */
export const Flat: Story = {
  render: () => (
    <View className="max-w-md"><Card elevation="flat"><Text>Flat card: ring only, no plate.</Text></Card></View>
  ),
};
/** elevation="raised" steps the plate further out. */
export const Raised: Story = {
  render: () => (
    <View className="max-w-md"><Card elevation="raised"><Text>Raised card for overlays.</Text></Card></View>
  ),
};

/** The default card in each preset, as screens use it (children only, className gap). */
export const Presets: Story = {
  render: () => (
    <View className="gap-6 md:flex-row md:flex-wrap">
      {PRESETS.map((d) => (
        <Card key={d} preset={d} className="gap-3 md:w-80">
          <Text variant="heading">{PRESET_NAME[d]}</Text>
          <Text tone="muted">Sign out on this device only.</Text>
        </Card>
      ))}
    </View>
  ),
};

/** The canvas the play tests read: semantic token name to its value on `el`. */
function tokenOn(el: Element, name: string): string {
  return getComputedStyle(el).getPropertyValue(`--color-${name}`).trim().toUpperCase();
}

/**
 * Every night face must hold the dark value of every semantic colour, whatever
 * the page scheme. Next lowers light-dark() so the tokens settle at :root; the
 * face's scheme-dark redeclares them (theme.css) or a text-text heading comes
 * out black on night. This canvas keeps native light-dark(), so the test reads
 * the declared tokens, not the painted colour.
 */
function assertNightFaces(canvasElement: HTMLElement, expected: number) {
  const faces = canvasElement.querySelectorAll('article .scheme-dark');
  if (faces.length < expected) throw new Error(`expected ${expected} night faces, found ${faces.length}`);
  for (const face of faces) {
    for (const [name, { dark }] of Object.entries(semantic)) {
      const got = tokenOn(face, name);
      if (got !== dark.toUpperCase()) throw new Error(`--color-${name} on a night face is ${got}, want ${dark}`);
    }
  }
}

/** The facade keeps its own night scheme, so token text inside stays legible on a light page. */
export const OnLightPage: Story = {
  render: () => (
    <View className="scheme-light gap-4 bg-surface p-6">
      <Text>The page is light; the card is still night.</Text>
      <View className="max-w-md"><Card className="gap-4"><SettingsBody /></Card></View>
    </View>
  ),
  play: ({ canvasElement }) => assertNightFaces(canvasElement, 1),
};

const VARIANTS: Exclude<CardVariant, 'default'>[] = ['cornerCut', 'beam', 'notch'];

/**
 * Each variant with screen content: a themed heading, a muted body and a
 * caption footer, on a light page. cornerCut and beam read the night palette;
 * notch reads its tone's on-face step.
 */
export const VariantsOnLightPage: Story = {
  render: () => (
    <View className="scheme-light gap-6 bg-surface p-6 md:flex-row md:flex-wrap">
      {VARIANTS.map((v) => (
        <Card key={v} variant={v} preset="amber" className="gap-3 md:w-80">
          <Text variant="heading">{v}</Text>
          <Text tone="muted">Sign out on this device only.</Text>
          <Text variant="caption" tone="muted">Last active 2 hours ago</Text>
        </Card>
      ))}
    </View>
  ),
  play: ({ canvasElement }) => {
    assertNightFaces(canvasElement, 2);
    // Amber is orange; its notch face takes night ink, so the heading paints ink-950.
    const notch = canvasElement.querySelectorAll('article')[2];
    const heading = [...(notch?.querySelectorAll('*') ?? [])].find((e) => e.textContent === 'notch' && !e.children.length);
    const color = heading ? getComputedStyle(heading).color : 'missing';
    if (color !== 'rgb(0, 4, 28)') throw new Error(`notch heading paints ${color}, want ink-950`);
  },
};

const TONES = [undefined, 'orange', 'royal', 'carolina', 'leaf', 'apple', 'brick'] as const;
const night = (S: React.ComponentType) => <View className="max-w-md bg-ink-950 p-6"><S /></View>;

const neonArgTypes = {
  preset: { control: 'inline-radio', options: PRESETS },
  tone: { control: 'select', options: TONES },
  size: { control: 'inline-radio', options: ['sm', 'md', 'lg', 'xl'] },
  corner: { control: 'inline-radio', options: ['top-left', 'top-right', 'bottom-right', 'bottom-left', 'all'] },
  beamVariant: { control: 'inline-radio', options: ['single', 'dual', 'pulse'] },
  notchSides: { control: 'check', options: ['top', 'right', 'bottom', 'left'] },
  notchSize: { control: { type: 'range', min: 0, max: 24, step: 1 } },
  notchWidth: { control: { type: 'range', min: 24, max: 160, step: 4 } },
  notchSkew: { control: { type: 'range', min: 0, max: 24, step: 1 } },
  cornerSize: { control: { type: 'range', min: 0, max: 40, step: 2 } },
  duration: { control: { type: 'range', min: 1, max: 12, step: 0.5 } },
} as const;

/** NeonBlade notch card: a solid tone face with notches bitten out of its sides. */
export const Notch: Story = {
  args: {
    variant: 'notch', preset: 'amber', title: 'Walnut sideboard',
    description: 'Oiled walnut, brass pulls and a travertine top, made to order in eight weeks.',
    notchSides: ['top'],
  },
  argTypes: neonArgTypes,
  decorators: [night],
};

/** NeonBlade neon-glow card: night face in a heavy tone ring at the media radius, glow as the accent. */
export const CornerCut: Story = {
  args: {
    variant: 'cornerCut', preset: 'cobalt', title: 'Wall Street',
    description: 'Twelve narrow blocks of glass and one spire. The tightest streets in the city.',
  },
  argTypes: neonArgTypes,
  decorators: [night],
};

/** NeonBlade border-beam card: a light runs the ring, a Kinetrell loop on web. */
export const Beam: Story = {
  args: {
    variant: 'beam', preset: 'azure', title: 'Level 90 bridge',
    description: 'Smoked glass, a steel base and a lamp that dims with the evening.',
    beamVariant: 'single', duration: 4,
  },
  argTypes: neonArgTypes,
  decorators: [night],
};

/** Rounded is the default; `rounded={false}` brings back the corner cut, kept for the labs routes only. */
export const Rounded: Story = {
  render: () => (
    <View className="gap-4 bg-ink-950 p-6 md:flex-row">
      <Card title="Default" description="The media radius, 10px." className="md:flex-1" />
      <Card title="Labs only" description="rounded={false}: the corner cut." rounded={false} className="md:flex-1" />
    </View>
  ),
};

/** G1: the light console face — raised surface, themed type, no frame or glow. */
export const PageSurface: Story = {
  render: () => (
    <View className="max-w-md gap-4 p-4">
      <Card surface="page" title="Console section" description="The page surface: a raised panel and a keyline." />
      <View className="scheme-dark">
        <Card surface="page" title="Night scheme" description="The same face follows the scheme." />
      </View>
    </View>
  ),
};

/**
 * The page surface with an icon tile, a populated body, and a card with no
 * padding holding a flush photo. Card has no loading, empty or error state of
 * its own: the content a screen drops in carries those.
 */
export const States: Story = {
  render: () => (
    <View className="gap-4 p-4 md:flex-row md:flex-wrap">
      <Card surface="page" title="Delivery" description="White-glove delivery to the room of your choice." className="md:w-80" />
      <Card surface="page" icon={<Text>1</Text>} title="Fabric samples" description="Up to five swatches, posted in two days." className="md:w-80" />
      <Card surface="page" padded={false} className="md:w-80">
        <Photo image={productImage('arc-sofa', 'packshot')} alt="Arc sofa" rounded={false} className="aspect-[4/5] w-full" sizes="320px" />
        <View className="gap-1 p-5">
          <Text variant="heading">Arc sofa</Text>
          <Text tone="muted">Bouclé, oak base.</Text>
        </View>
      </Card>
    </View>
  ),
};
