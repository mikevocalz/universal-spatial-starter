import type { Meta, StoryObj } from '@storybook/react-vite';
import { NeonBarChart } from './charts/NeonBarChart';
import { NeonDonutChart } from './charts/NeonDonutChart';
import { NeonLineChart } from './charts/NeonLineChart';
import { NeonSparkline } from './charts/NeonSparkline';
import { StatCard } from './charts/StatCard';
import type { Preset } from './preset/presets';
import { REGIONS, PRESET_NAMES, VISITS, SPARK, SPARK_DOWN, TYPES, presetControl } from './charts/story-fixtures';
import { Heading } from './html';
import { StoryPanel } from './charts/StoryPanel';
import { View } from './tw';
import { LoadingSkeleton } from './LoadingSkeleton';
import { Banner } from './Banner';

const meta: Meta = {
  title: 'Charts/All charts',
  parameters: {
    layout: 'fullscreen',
    backgrounds: { disable: true },
    docs: { description: { component: 'Every NeonBlade chart port on one page: Neon Line Chart, Neon Bar Chart, Neon Donut Chart, Neon Sparkline, Stat Card. Each also has its own story under Charts.' } },
  },
};
export default meta;

const Panel = StoryPanel;

/**
 * Every chart on one page, themed by the preset control. One preset at a
 * time: each Skia surface on web holds a WebGL context and Chrome keeps about
 * sixteen, so four presets of everything would drop the oldest canvases.
 */
export const All: StoryObj<{ preset: Preset }> = {
  name: 'All charts',
  args: { preset: 'amber' },
  argTypes: { preset: presetControl },
  render: ({ preset }) => (
    <View className="min-h-screen gap-4 bg-ink-950 p-4 md:p-8">
      <Heading level={1} className="my-0 font-display text-3xl text-white md:text-4xl">{PRESET_NAMES[preset]}</Heading>
      <View className="gap-4 md:flex-row md:flex-wrap">
        <View className="md:grow md:basis-[40%]">
          <Panel title="Visits and orders">
            <NeonLineChart
              data={VISITS}
              series={[{ dataKey: 'visits', label: 'Visits' }, { dataKey: 'orders', label: 'Orders' }]}
              preset={preset}
              height={220}
            />
          </Panel>
        </View>
        <View className="md:grow md:basis-[40%]">
          <Panel title="Orders by region">
            <NeonBarChart data={REGIONS} dataKey="orders" label="Orders" preset={preset} height={220} />
          </Panel>
        </View>
        <View className="md:grow md:basis-[40%]">
          <Panel title="Orders by room">
            <NeonDonutChart data={TYPES} preset={preset} height={220} />
          </Panel>
        </View>
        <View className="md:grow md:basis-[40%]">
          <Panel title="Orders and returns">
            <NeonBarChart
              data={REGIONS}
              series={[{ dataKey: 'orders', label: 'Orders' }, { dataKey: 'returns', label: 'Returns' }]}
              layout="horizontal"
              preset={preset}
              height={220}
            />
          </Panel>
        </View>
        <View className="gap-4 md:grow md:basis-[40%] md:flex-row">
          <StatCard className="md:flex-1" surface="night" label="Orders placed" value="1,284" trend="up" change="+12.4%" changeLabel="vs last week" sparkData={SPARK} preset={preset} />
          <StatCard className="md:flex-1" surface="night" label="Avg. chase" value="38" unit="s" trend="down" change="-4.1%" changeLabel="vs last week" sparkData={SPARK_DOWN} color="royal" preset={preset} />
        </View>
        <View className="md:grow md:basis-[40%]">
          <Panel title="Sparklines">
            <View className="flex-row flex-wrap items-center gap-6">
              <NeonSparkline data={SPARK} preset={preset} width={140} height={40} label="Visits" />
              <NeonSparkline data={SPARK_DOWN} preset={preset} width={140} height={40} label="Chase time" keyline />
            </View>
          </Panel>
        </View>
      </View>
    </View>
  ),
};


/** States: populated, plus the loading and error panels a dashboard shows in a chart's place. The charts take data only, so they have no empty, loading or error state of their own. */
export const States: StoryObj<{ preset: Preset }> = {
  args: { preset: 'amber' },
  render: ({ preset }) => (
    <View className="min-h-screen gap-4 bg-ink-950 p-4 md:flex-row md:flex-wrap md:p-8">
      <View className="md:grow md:basis-[30%]">
        <Panel title="Orders by region">
          <NeonBarChart data={REGIONS} dataKey="orders" label="Orders" preset={preset} height={200} />
        </Panel>
      </View>
      <View className="md:grow md:basis-[30%]">
        <Panel title="Orders by room">
          <LoadingSkeleton variant="card" preset={preset} />
        </Panel>
      </View>
      <View className="md:grow md:basis-[30%]">
        <Panel title="Visits and orders">
          <Banner tone="danger" title="Couldn't load visits" description="The analytics read failed. Try again in a minute." />
        </Panel>
      </View>
    </View>
  ),
};
