import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from './Card';
import { Button } from './Button';
import { CardSlider } from './cards/CardSlider';
import { PRESET_NAME, PRESETS, type Preset } from './preset/presets';
import { Heading, Main, Paragraph, Section } from './html';
import { View } from './tw';

const meta = {
  title: 'Cards/All',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const COPY: Record<Preset, { notch: string; cut: string; beam: string; line: string }> = {
  cobalt: { notch: 'Glass desk', cut: 'Steel frame', beam: 'Studio lamp', line: 'Smoked glass on a slim steel frame, sized for a corner office.' },
  amber: { notch: 'Brass pendant', cut: 'Oak bench', beam: 'Linen sofa', line: 'Warm brass, oiled oak and oatmeal linen in late-afternoon light.' },
  clay: { notch: 'Terracotta chair', cut: 'Leather ottoman', beam: 'Clay vase', line: 'Terracotta velvet, cognac leather and fired clay in one corner.' },
  azure: { notch: 'Outdoor lounger', cut: 'Teak table', beam: 'Terrace set', line: 'Teak and outdoor weave for a terrace that faces the water.' },
};

/** Labs only: every NeonBlade card variant (`surface="night"`) in every preset, then the card slider. One column at 390px, more from md. */
export const All: Story = {
  render: () => (
    <Main className="min-h-screen gap-10 bg-ink-950 px-4 py-8 md:px-10">
      {PRESETS.map((d) => (
        <Section key={d} aria-label={PRESET_NAME[d]} className="gap-4">
          <Heading level={2} className="my-0 font-display text-2xl text-ink-50">{PRESET_NAME[d]}</Heading>
          <View className="gap-6 md:flex-row">
            <Card className="md:flex-1" surface="night" variant="notch" preset={d} title={COPY[d].notch} description={COPY[d].line} />
            <Card className="md:flex-1" surface="night" variant="cornerCut" preset={d} title={COPY[d].cut} description={COPY[d].line}>
              <Button cut preset={d} size="sm" title="Add to bag" onPress={() => {}} />
            </Card>
            <Card className="md:flex-1" surface="night" variant="beam" preset={d} title={COPY[d].beam} description={COPY[d].line} beamVariant={d === 'azure' ? 'dual' : d === 'clay' ? 'pulse' : 'single'} />
          </View>
        </Section>
      ))}
      <Section aria-label="Card slider" className="gap-4">
        <Heading level={2} className="my-0 font-display text-2xl text-ink-50">Card slider</Heading>
        <Paragraph className="my-0 text-silver-300">Swipe, scroll, use the buttons, or focus the track and press the arrow keys.</Paragraph>
        <CardSlider label="Blocks by preset" visibleCount={{ sm: 1, md: 2, xl: 3 }} preset="amber">
          {PRESETS.flatMap((d) => [
            <Card key={`${d}-n`} surface="night" variant="notch" preset={d} title={COPY[d].notch} description={COPY[d].line} />,
            <Card key={`${d}-b`} surface="night" variant="cornerCut" preset={d} title={COPY[d].cut} description={COPY[d].line} />,
          ])}
        </CardSlider>
      </Section>
    </Main>
  ),
};

/** States: two default ATELIER cards and the labs night facade with its corner cut (`rounded={false}`). A card is a container, so it has no empty, loading or error state of its own. */
export const States: Story = {
  render: () => (
    <Main className="gap-6 bg-bg px-4 py-8 md:flex-row md:px-10">
      <Card className="md:flex-1" title="Oak bench" description="Oiled oak, 160 cm." />
      <Card className="md:flex-1" title="Linen sofa" description="Oatmeal linen over a beech frame." />
      <Card className="md:flex-1" surface="night" variant="cornerCut" preset="amber" rounded={false} title="Labs only: cut corner" description="The NeonBlade facade, kept for the labs routes." />
    </Main>
  ),
};
