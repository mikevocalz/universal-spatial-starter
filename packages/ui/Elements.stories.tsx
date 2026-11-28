import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge';
import { Button } from './Button';
import { DialogCard } from './Dialog';
import { AccentFrame } from './elements/AccentFrame';
import { Timeline } from './elements/Timeline';
import { PRESET_NAME, type Preset } from './preset/presets';
import { Heading, Paragraph, Section } from './html';
import { presetControl } from './progress/story-kit';
import { ToastCard } from './ToastCard';
import { View } from './tw';

const STOPS = [
  { date: 'Mon', title: 'Kickoff', description: 'Team formed.' },
  { date: 'Tue', title: 'First draft', description: 'First milestone reached.', badge: 'New' },
  { date: 'Wed', title: 'Review', description: 'Three items in review.', active: true },
  { date: 'Thu', title: 'Beta', description: 'Opens next.' },
];

function AllElements({ preset }: { preset: Preset }) {
  const name = PRESET_NAME[preset];
  return (
    <View className="gap-8 bg-ink-950 p-4 md:p-8">
      <Section className="gap-1">
        <Heading level={2} className="my-0 font-display text-2xl text-ink-50">{name} elements</Heading>
        <Paragraph className="my-0 text-sm text-silver-300">Accent frame, neon badge, facade dialog, storefront toast and the subway timeline.</Paragraph>
      </Section>

      <View className="gap-8 lg:flex-row">
        <View className="gap-8 lg:flex-1">
          <Section className="gap-4">
            <Heading level={3} className="my-0 font-display text-base text-ink-50">Accent frame</Heading>
            <View className="gap-8 px-2 md:flex-row">
              <AccentFrame preset={preset} bgVariant="subtle" className="md:flex-1">
                <Paragraph className="my-0 font-display text-lg text-ink-50">Setback</Paragraph>
              </AccentFrame>
              <AccentFrame preset={preset} cornerStyle="cornice" mode="quad" bgVariant="solid" className="md:flex-1">
                <Paragraph className="my-0 font-display text-lg text-ink-50">Cornice</Paragraph>
              </AccentFrame>
            </View>
          </Section>

          <Section className="gap-4">
            <Heading level={3} className="my-0 font-display text-base text-ink-50">Badges</Heading>
            <View className="flex-row flex-wrap items-center gap-3">
              <Badge variant="neon" preset={preset} label={name} size="md" />
              <Badge variant="neon" preset={preset} label="Live" dot="pulse" />
              <Badge variant="neon" preset={preset} label="Outline" fill="outline" />
              <Badge variant="neon" preset={preset} label="Ghost" fill="ghost" shape="rectangle" />
            </View>
          </Section>

          <Section className="gap-4">
            <Heading level={3} className="my-0 font-display text-base text-ink-50">Toasts</Heading>
            <ToastCard appearance="neon" preset={preset} title="Sofa held" description={`${name} is held for you until Friday.`} />
            <ToastCard appearance="neon" preset={preset} variant="success" title="Saved" onDismiss={() => {}} />
            <ToastCard appearance="neon" preset={preset} variant="error" title="Couldn't hold the sofa" description="The last one just sold. Try another finish." action={{ label: 'Retry', onPress: () => {} }} />
          </Section>
        </View>

        <View className="gap-8 lg:flex-1">
          <Section className="gap-4">
            <Heading level={3} className="my-0 font-display text-base text-ink-50">Dialog</Heading>
            <DialogCard
              variant="neon"
              preset={preset}
              size="full"
              title="Hold this sofa?"
              description="We hold it at this price until Friday."
              onClose={() => {}}
              actions={
                <>
                  <Button title="Not now" variant="ghost" onPress={() => {}} />
                  <Button title="Add to bag" onPress={() => {}} />
                </>
              }
            />
          </Section>

          <Section className="gap-4">
            <Heading level={3} className="my-0 font-display text-base text-ink-50">Timeline</Heading>
            <Timeline preset={preset} items={STOPS} dotAnim="ping" accessibilityLabel="Route progress" />
          </Section>
        </View>
      </View>
    </View>
  );
}

const meta = {
  title: 'Elements/All',
  component: AllElements,
  parameters: { layout: 'fullscreen' },
  args: { preset: 'amber' },
  argTypes: { preset: presetControl },
} satisfies Meta<typeof AllElements>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Showcase: Story = {};
export const Cobalt: Story = { args: { preset: 'cobalt' } };
export const Clay: Story = { args: { preset: 'clay' } };
export const Azure: Story = { args: { preset: 'azure' } };
