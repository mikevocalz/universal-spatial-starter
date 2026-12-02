import type { Meta, StoryObj } from '@storybook/react-vite';
import { PRESET_NAME, type Preset } from './preset/presets';
import { Heading, Paragraph, Section } from './html';
import { ArrowLoader, CircularProgress, ProgressBar, RainLoader, TurbineLoader } from './progress';
import { presetControl } from './progress/story-kit';
import { View } from './tw';
import { check } from './story-assert';

interface AllArgs {
  preset: Preset;
  value: number;
}

function AllProgress({ preset, value }: AllArgs) {
  return (
    <View className="gap-6 bg-ink-950 p-4 md:p-8">
      <Section className="gap-1">
        <Heading level={2} className="my-0 font-display text-2xl text-ink-50">{PRESET_NAME[preset]} progress</Heading>
        <Paragraph className="my-0 text-sm text-silver-300">Left column shows the value, right column the indeterminate loop.</Paragraph>
      </Section>
      {[
        ['Skyline bar', <ProgressBar key="v" preset={preset} value={value} showLabel label="Building the block" />, <ProgressBar key="i" preset={preset} indeterminate showLabel label="Loading" />],
        ['Window loader', <RainLoader key="v" preset={preset} value={value} size="lg" />, <RainLoader key="i" preset={preset} size="lg" />],
        ['Subway arrows', <ArrowLoader key="v" preset={preset} value={value} />, <ArrowLoader key="i" preset={preset} />],
        ['Token ring', <CircularProgress key="v" preset={preset} value={value} size="md" subLabel="done" />, <CircularProgress key="i" preset={preset} indeterminate size="md" centerLabel="GO" />],
        ['Rooftop fan', <TurbineLoader key="v" preset={preset} value={value} size="md" />, <TurbineLoader key="i" preset={preset} size="md" />],
      ].map(([name, determinate, busy]) => (
        <Section key={name as string} className="gap-3 border-t-2 border-ink-800 pt-4">
          <Heading level={3} className="my-0 font-display text-base text-ink-50">{name}</Heading>
          <View className="gap-6 md:flex-row md:items-center">
            <View className="md:flex-1">{determinate}</View>
            <View className="md:flex-1">{busy}</View>
          </View>
        </Section>
      ))}
    </View>
  );
}

const meta = {
  title: 'Progress/All',
  component: AllProgress,
  parameters: { layout: 'fullscreen' },
  args: { preset: 'amber', value: 64 },
  argTypes: {
    preset: presetControl,
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
  },
} satisfies Meta<typeof AllProgress>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Browser check: every drawing carries a real `<progress>`. The five value
 * rows report 64 of 100; the five busy rows have no value (the browser's
 * indeterminate state).
 */
export const Showcase: Story = {
  play: async ({ canvas }) => {
    const bars = canvas.getAllByRole('progressbar');
    check(bars.length === 10, `expected 10 progressbars, found ${bars.length}`);
    for (const bar of bars) check(bar instanceof HTMLProgressElement, `progressbar is <${bar.tagName.toLowerCase()}>`);
    const valued = bars.filter((b) => b.hasAttribute('value'));
    check(valued.length === 5, `expected 5 with a value, found ${valued.length}`);
    for (const b of valued) check((b as HTMLProgressElement).value === 64, `value ${(b as HTMLProgressElement).value}, not 64`);
  },
};
export const Cobalt: Story = { args: { preset: 'cobalt', value: 30 } };
export const Clay: Story = { args: { preset: 'clay', value: 80 } };
export const Azure: Story = { args: { preset: 'azure', value: 100 } };

/** States: empty (0), part done, complete (100) and indeterminate (loading), on the skyline bar and the token ring. A progress indicator has no error state; the screen reports the failure. */
export const States: Story = {
  render: () => (
    <View className="gap-6 bg-ink-950 p-4 md:p-8">
      {[0, 64, 100].map((v) => (
        <View key={v} className="gap-6 md:flex-row md:items-center">
          <View className="md:flex-1"><ProgressBar preset="amber" value={v} showLabel label={`Uploading photos, ${v}%`} /></View>
          <CircularProgress preset="amber" value={v} size="sm" />
        </View>
      ))}
      <View className="gap-6 md:flex-row md:items-center">
        <View className="md:flex-1"><ProgressBar preset="amber" indeterminate showLabel label="Loading" /></View>
        <CircularProgress preset="amber" indeterminate size="sm" />
      </View>
    </View>
  ),
};
