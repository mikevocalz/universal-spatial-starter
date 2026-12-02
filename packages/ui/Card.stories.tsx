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

/** No props: the ATELIER card, a raised panel with a `border` keyline at the media radius. Light and dark come from the tokens. */
export const Default: Story = {
  args: { className: 'gap-4' },
  argTypes: { padded: { control: 'boolean' } },
  render: (args) => (
    <View className="max-w-md p-4">
      <Card {...args}><SettingsBody /></Card>
    </View>
  ),
};

/** The page face inside a `scheme-dark` scope: the same card follows the scheme. */
export const PageSurface: Story = {
  render: () => (
    <View className="max-w-md gap-4 p-4">
      <Card title="Console section" description="The page surface: a raised panel and a keyline." />
      <View className="scheme-dark bg-bg p-4">
        <Card title="Night scheme" description="The same face follows the scheme." />
      </View>
    </View>
  ),
};

/**
 * A title-only card, a card with an icon tile, and a card with no padding
 * holding a flush photo. Card has no loading, empty or error state of its
 * own: the content a screen drops in carries those.
 */
export const States: Story = {
  render: () => (
    <View className="gap-4 p-4 md:flex-row md:flex-wrap">
      <Card title="Delivery" description="White-glove delivery to the room of your choice." className="md:w-80" />
      <Card icon={<Text>1</Text>} title="Fabric samples" description="Up to five swatches, posted in two days." className="md:w-80" />
      <Card padded={false} className="md:w-80">
        <Photo image={productImage('arc-sofa', 'packshot')} alt="Arc sofa" rounded={false} className="aspect-[4/5] w-full" sizes="320px" />
        <View className="gap-1 p-5">
          <Text variant="heading">Arc sofa</Text>
          <Text tone="muted">Bouclé, oak base.</Text>
        </View>
      </Card>
    </View>
  ),
};

/** Every night face must hold the dark value of every semantic colour, whatever the page scheme. */
function assertNightFaces(canvasElement: HTMLElement, expected: number) {
  const faces = canvasElement.querySelectorAll('article .scheme-dark');
  if (faces.length < expected) throw new Error(`expected ${expected} night faces, found ${faces.length}`);
  for (const face of faces) {
    for (const [name, { dark }] of Object.entries(semantic)) {
      const got = getComputedStyle(face).getPropertyValue(`--color-${name}`).trim().toUpperCase();
      if (got !== dark.toUpperCase()) throw new Error(`--color-${name} on a night face is ${got}, want ${dark}`);
    }
  }
}

const VARIANTS: Exclude<CardVariant, 'default'>[] = ['cornerCut', 'beam', 'notch'];

/**
 * Labs only: `surface="night"`, the NeonBlade facade. Each variant in each
 * preset at the media radius, the depth plate steps (flat, card, raised) and
 * `rounded={false}`, the corner cut. The night faces keep their dark tokens on
 * a light page.
 */
export const LabsNight: Story = {
  render: () => (
    <View className="scheme-light gap-6 bg-surface p-6">
      {PRESETS.map((d) => (
        <View key={d} className="gap-3 md:flex-row md:flex-wrap">
          {VARIANTS.map((v) => (
            <Card key={v} surface="night" variant={v} preset={d} className="gap-3 md:w-72">
              <Text variant="heading">{`${PRESET_NAME[d]} ${v}`}</Text>
              <Text tone="muted">Sign out on this device only.</Text>
            </Card>
          ))}
        </View>
      ))}
      <View className="gap-3 md:flex-row md:flex-wrap">
        <Card surface="night" elevation="flat" className="md:w-72"><Text>Flat: ring only, no plate.</Text></Card>
        <Card surface="night" elevation="raised" className="md:w-72"><Text>Raised: the plate steps further out.</Text></Card>
        <Card surface="night" rounded={false} title="Corner cut" description="rounded={false}" className="md:w-72" />
      </View>
    </View>
  ),
  // The night frames load on first use, so the faces appear a tick after mount.
  play: async ({ canvasElement }) => {
    // The night frames load on first use, so the faces appear a tick after mount: retry for up to two seconds.
    for (let tries = 0; ; tries += 1) {
      try {
        return assertNightFaces(canvasElement, 2);
      } catch (error) {
        if (tries >= 40) throw error;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
  },
};
