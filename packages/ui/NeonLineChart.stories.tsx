import type { Meta, StoryObj } from '@storybook/react-vite';
import { NeonLineChart } from './charts/NeonLineChart';
import { StoryPage, StoryPanel } from './charts/StoryPanel';
import { PRESET_NAMES, PRESETS, VISITS, curveControl, presetControl, glowControl } from './charts/story-fixtures';
import { View } from './tw';

const meta = {
  title: 'Charts/Neon Line Chart',
  component: NeonLineChart,
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: 'NeonLineChart, the port of NeonBlade neon-line-chart (Neon Line Chart).' } },
  },
  args: {
    data: VISITS,
    series: [{ dataKey: 'visits', label: 'Visits' }, { dataKey: 'orders', label: 'Orders' }],
    preset: 'amber',
    height: 280,
    area: true,
    grid: true,
    keyline: true,
    dots: false,
    curve: 'smooth',
    strokeWidth: 3,
    glowIntensity: 'low',
    showXAxis: true,
    showYAxis: true,
    selectable: true,
    indicator: true,
    title: 'Visits, 2026',
  },
  argTypes: { preset: presetControl, glowIntensity: glowControl, curve: curveControl, color: { control: 'color' } },
} satisfies Meta<typeof NeonLineChart>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every prop as a control. Hover or drag across the plot to read a month. */
export const Playground: Story = {
  name: 'Neon Line Chart',
  render: (args) => (
    <StoryPage>
      <StoryPanel title="Visits and orders" note="Hover or drag across the plot to read a month.">
        <NeonLineChart {...args} />
      </StoryPanel>
    </StoryPage>
  ),
};

/** NeonBlade's dots and curve options: markers on each point, straight and stepped lines. */
export const DotsAndCurves: Story = {
  name: 'Dots and curves',
  render: (args) => (
    <StoryPage>
      <View className="gap-4 md:flex-row">
        <View className="md:flex-1">
          <StoryPanel title="Linear with dots">
            <NeonLineChart data={VISITS} dataKey="visits" label="Visits" preset={args.preset} curve="linear" dots height={200} />
          </StoryPanel>
        </View>
        <View className="md:flex-1">
          <StoryPanel title="Step after">
            <NeonLineChart data={VISITS} dataKey="orders" label="Orders" preset={args.preset} curve="stepAfter" area={false} height={200} />
          </StoryPanel>
        </View>
      </View>
    </StoryPage>
  ),
};

/** One preset per panel. */
export const Presets: Story = {
  render: () => (
    <StoryPage>
      <View className="gap-4 md:flex-row md:flex-wrap">
        {PRESETS.map((d) => (
          <View key={d} className="md:w-[calc(50%-0.5rem)]">
            <StoryPanel title={PRESET_NAMES[d]}>
              <NeonLineChart data={VISITS} dataKey="visits" label="Visits" preset={d} height={160} />
            </StoryPanel>
          </View>
        ))}
      </View>
    </StoryPage>
  ),
};
