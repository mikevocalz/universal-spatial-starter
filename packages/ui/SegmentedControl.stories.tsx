import type { Meta, StoryObj } from '@storybook/react-vite';
import { SegmentedControl } from './SegmentedControl';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './tw';
import { CONTROL_TONES, type ControlTone } from './preset/tones';
import { PRESETS, PRESET_NAME, type Preset } from './preset/presets';
import { Heading } from './Heading';
import { check, until } from './story-assert';

const RANGE = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;
type Range = (typeof RANGE)[number]['value'];

// Generic component: a bare Meta, as with DataTable — `typeof SegmentedControl`
// cannot be pinned to one option type.
const meta: Meta<{ variant?: 'default' | 'neon'; preset?: Preset; tone?: ControlTone }> = {
  title: 'UI/SegmentedControl',
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'neon'] },
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
};
export default meta;
type Story = StoryObj<typeof meta>;

function Live({ variant, preset, tone }: { variant?: 'default' | 'neon'; preset?: Preset; tone?: ControlTone }) {
  const store = useInstanceStore<{ value: Range }>(() => ({ value: 'week' }));
  const value = useStore(store, (s) => s.value);
  return (
    <SegmentedControl aria-label="Range" options={RANGE} value={value} onChange={(v) => store.setState({ value: v })}
      variant={variant} preset={preset} tone={tone} />
  );
}

/** The kit track: sunken, control radius; the selected segment raised under an `accent` edge. Click to switch. */
export const Selection: Story = {
  render: (args) => (
    <View className="max-w-content-form gap-4 p-4">
      <Live {...args} />
      <SegmentedControl aria-label="Year range" options={RANGE} value="year" onChange={() => {}} />
      <SegmentedControl
        aria-label="Filter"
        options={[
          { value: 'all', label: 'All' },
          { value: 'unread', label: 'Unread' },
        ]}
        value="unread"
        onChange={() => {}}
      />
    </View>
  ),
  /** Browser check: a named radio group, one checked radio, and only the checked radio in the Tab order. */
  play: async ({ canvas }) => {
    const group = canvas.getByRole('radiogroup', { name: 'Range' });
    const radios = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]'));
    check(radios.filter((r) => r.getAttribute('aria-checked') === 'true').length === 1, 'not exactly one checked radio');
    check(radios.filter((r) => r.tabIndex === 0).length === 1, 'more than one radio is a Tab stop');
  },
};

/** Keyboard focus: Tab lands on the checked segment (ringed in `focus`); ArrowRight moves and selects. */
export const Focus: Story = {
  render: () => <View className="max-w-content-form p-4"><Live /></View>,
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    check(document.activeElement === canvas.getByRole('radio', { name: 'Week' }), 'Tab did not land on the checked segment');
    await userEvent.keyboard('{ArrowRight}');
    await until(() => canvas.getByRole('radio', { name: 'Month' }).getAttribute('aria-checked') === 'true', 'ArrowRight did not select Month');
    check(document.activeElement === canvas.getByRole('radio', { name: 'Month' }), 'focus did not follow the selection');
  },
};

/** Labs only: `variant="neon"` draws the night well with a solid tone segment; `tone`, `preset` and `rounded` apply here. */
export const LabsNeon: Story = {
  name: 'Labs (neon)',
  render: () => (
    <View className="gap-4 p-4">
      {PRESETS.map((d) => (
        <SegmentedControl key={d} variant="neon" aria-label={`${PRESET_NAME[d]} range`} preset={d} options={RANGE} value="month" onChange={() => {}} />
      ))}
      <SegmentedControl variant="neon" rounded={false} aria-label="Square range" tone="leaf" options={RANGE} value="week" onChange={() => {}} />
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
    />
  );
}

/**
 * Narrow parents: the track wraps onto a second row instead of clipping, so
 * "Azure" stays visible and tappable at a 280px phone panel. Keyboard:
 * Tab reaches only the checked radio; arrows move and select with wrap,
 * Home/End jump.
 */
export const Narrow: Story = {
  render: () => (
    <View className="gap-6 p-4">
      <View className="w-[280px] gap-2 border border-dashed border-border p-2">
        <LivePresets label="Preset (280px)" />
      </View>
      <View className="w-[348px] gap-2 border border-dashed border-border p-2">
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
