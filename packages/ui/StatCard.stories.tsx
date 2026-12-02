import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatCard } from './charts/StatCard';
import { StoryPage } from './charts/StoryPanel';
import { PRESET_NAMES, PRESETS, SPARK, SPARK_DOWN, presetControl, glowControl } from './charts/story-fixtures';
import { View } from './tw';

const meta = {
  title: 'Charts/Stat Card',
  component: StatCard,
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: 'StatCard, the port of NeonBlade stat-card (Stat Card).' } },
  },
  args: {
    label: 'Orders placed',
    value: '1,284',
    trend: 'up',
    change: '+12.4%',
    changeLabel: 'vs last week',
    sparkData: SPARK,
    preset: 'amber',
    glowIntensity: 'none',
  },
  argTypes: {
    preset: presetControl,
    glowIntensity: glowControl,
    trend: { control: 'inline-radio', options: ['up', 'down', 'neutral'] },
    color: { control: 'inline-radio', options: [undefined, 'orange', 'royal', 'carolina', 'leaf', 'apple'] },
    background: { control: 'color' },
  },
} satisfies Meta<typeof StatCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  name: 'Stat Card',
  render: (args) => (
    <StoryPage>
      <View className="max-w-sm">
        <StatCard {...args} />
      </View>
    </StoryPage>
  ),
};

export const Presets: Story = {
  render: () => (
    <StoryPage>
      <View className="gap-4 md:flex-row">
        {PRESETS.map((d) => (
          <StatCard
            key={d}
            className="md:flex-1"
            label={PRESET_NAMES[d]}
            value={d === 'clay' ? '318' : '1,042'}
            trend={d === 'clay' ? 'down' : 'up'}
            change={d === 'clay' ? '-2.0%' : '+8.3%'}
            sparkData={d === 'clay' ? SPARK_DOWN : SPARK}
            preset={d}
            glowIntensity={d === 'azure' ? 'medium' : 'none'}
          />
        ))}
      </View>
    </StoryPage>
  ),
};

/** G1: the light stat tile — no sparkline, themed type on the raised face. */
export const PageSurface: Story = {
  render: () => (
    <View className="max-w-xs gap-4 p-4">
      <StatCard label="Members" value="1,204" surface="page" trend="up" change="+3.1%" changeLabel="vs last week" />
      <View className="scheme-dark">
        <StatCard label="Members" value="1,204" surface="page" trend="up" change="+3.1%" />
      </View>
    </View>
  ),
};

/** States: trend up, down and flat, a value without a change, the page surface, and the labs corner cut (`rounded={false}`). A stat card has no empty, loading or error state; the dashboard shows LoadingSkeleton or a Banner in its place. */
export const States: Story = {
  render: () => (
    <StoryPage>
      <View className="gap-4 md:flex-row md:flex-wrap">
        <StatCard className="md:w-72" label="Orders placed" value="1,284" trend="up" change="+12.4%" changeLabel="vs last week" sparkData={SPARK} glowIntensity="none" />
        <StatCard className="md:w-72" label="Returns" value="18" trend="down" change="-2.0%" changeLabel="vs last week" sparkData={SPARK_DOWN} glowIntensity="none" />
        <StatCard className="md:w-72" label="Open consultations" value="7" trend="neutral" change="0%" glowIntensity="none" />
        <StatCard className="md:w-72" label="Members" value="1,204" surface="page" />
        <StatCard className="md:w-72" label="Labs only: cut corner" value="1,042" rounded={false} glowIntensity="none" />
      </View>
    </StoryPage>
  ),
};
