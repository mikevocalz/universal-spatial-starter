import type { Meta, StoryObj } from '@storybook/react-vite';
import { SegmentedControl } from './SegmentedControl';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './tw';
import { CONTROL_TONES, type ControlTone } from './preset/tones';
import { PRESETS, PRESET_NAME, type Preset } from './preset/presets';
import { Heading } from './Heading';

const RANGE = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;
type Range = (typeof RANGE)[number]['value'];

// Generic component: a bare Meta, as with DataTable — `typeof SegmentedControl`
// cannot be pinned to one option type.
const meta: Meta<{ preset?: Preset; tone?: ControlTone }> = {
  title: 'UI/SegmentedControl',
  argTypes: {
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
};
export default meta;
type Story = StoryObj<typeof meta>;

function Live({ preset, tone }: { preset?: Preset; tone?: ControlTone }) {
  const store = useInstanceStore<{ value: Range }>(() => ({ value: 'week' }));
  const value = useStore(store, (s) => s.value);
  return <SegmentedControl options={RANGE} value={value} onChange={(v) => store.setState({ value: v })} preset={preset} tone={tone} />;
}

/** No props: night well, active segment a solid Amber orange face. Click to switch. */
export const Selection: Story = {
  render: (args) => (
    <View className="max-w-content-form gap-4 p-4">
      <Live {...args} />
      <SegmentedControl options={RANGE} value="year" onChange={() => {}} />
      <SegmentedControl
        options={[
          { value: 'all', label: 'All' },
          { value: 'unread', label: 'Unread' },
        ]}
        value="unread"
        onChange={() => {}}
      />
    </View>
  ),
};

/** Preset showcase. */
export const Presets: Story = {
  render: () => (
    <View className="gap-4 p-4">
      {PRESETS.map((d) => (
        <SegmentedControl key={d} preset={d} options={RANGE} value="month" onChange={() => {}} />
      ))}
    </View>
  ),
};

const PRESET_OPTIONS = PRESETS.map((value) => ({ value, label: PRESET_NAME[value] }));

function LivePresets({ label }: { label: string }) {
  const store = useInstanceStore<{ value: Preset }>(() => ({ value: 'azure' }));
  const value = useStore(store, (s) => s.value);
  return (
    <SegmentedControl
      aria-label={label}
      options={PRESET_OPTIONS}
      value={value}
      onChange={(v) => store.setState({ value: v })}
      preset={value}
    />
  );
}

/**
 * Narrow parents: the well wraps onto a second row instead of clipping, so
 * "Azure" stays visible and tappable at a 280px phone panel. Keyboard:
 * Tab reaches only the checked radio; arrows move and select with wrap,
 * Home/End jump.
 */
export const Narrow: Story = {
  render: () => (
    <View className="gap-6 p-4">
      <View className="w-[280px] gap-2 border-2 border-dashed border-ink-700 p-2">
        <LivePresets label="Preset (280px)" />
      </View>
      <View className="w-[348px] gap-2 border-2 border-dashed border-ink-700 p-2">
        <LivePresets label="Preset (348px)" />
      </View>
    </View>
  ),
};

/** Named by a visible heading through aria-labelledby. */
export const LabelledBy: Story = {
  render: () => {
    const Example = () => {
      const store = useInstanceStore<{ value: Range }>(() => ({ value: 'month' }));
      const value = useStore(store, (s) => s.value);
      return (
        <View className="gap-2 p-4">
          <Heading level={3} id="range-heading">Range</Heading>
          <SegmentedControl aria-labelledby="range-heading" options={RANGE} value={value} onChange={(v) => store.setState({ value: v })} />
        </View>
      );
    };
    return <Example />;
  },
};
