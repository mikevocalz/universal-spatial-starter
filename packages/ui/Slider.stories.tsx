import type { Meta, StoryObj } from '@storybook/react-vite';
import { Slider } from './Slider';
import { useInstanceStore, useStore } from './use-instance-store';
import { View } from './tw';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { check } from './story-assert';

const meta = {
  title: 'UI/Slider',
  component: Slider,
  args: { value: 0.4, onValueChange: () => {}, label: 'Playback volume' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'neon'] },
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
  decorators: [(S) => <View className="max-w-content-form p-4"><S /></View>],
} satisfies Meta<typeof Slider>;
export default meta;
type Story = StoryObj<typeof meta>;

function LiveSlider(props: React.ComponentProps<typeof Slider>) {
  const store = useInstanceStore(() => ({ value: props.value }));
  const value = useStore(store, (s) => s.value);
  return <Slider {...props} value={value} onValueChange={(v) => store.setState({ value: v })} />;
}

/** The kit slider: sunken track, `accent` fill and thumb. Drag or use the arrow keys. */
export const Default: Story = { render: (args) => <LiveSlider {...args} /> };

/** Continuous, stepped and disabled, side by side. */
export const States: Story = {
  render: () => (
    <View className="gap-5">
      <LiveSlider label="Playback volume" value={0.4} onValueChange={() => {}} />
      <LiveSlider label="Rehearsal length" value={45} min={15} max={120} step={15} onValueChange={() => {}} />
      <Slider label="Locked" value={0.8} onValueChange={() => {}} disabled />
    </View>
  ),
  /** Browser check: a real range input named by its label, disabled when asked. */
  play: async ({ canvas }) => {
    const volume = canvas.getByRole('slider', { name: 'Playback volume' }) as HTMLInputElement;
    check(volume.type === 'range', `the slider is <input type=${volume.type}>`);
    check((canvas.getByRole('slider', { name: 'Locked' }) as HTMLInputElement).disabled, 'Locked is not disabled');
  },
};

/** Keyboard focus: Tab lands on the range input and rings the thumb in `focus`. The arrow keys then step the value (browser behaviour). */
export const Focus: Story = {
  render: () => <LiveSlider label="Rehearsal length" value={45} min={15} max={120} step={15} onValueChange={() => {}} />,
  play: async ({ canvas, userEvent }) => {
    const length = canvas.getByRole('slider', { name: 'Rehearsal length' }) as HTMLInputElement;
    await userEvent.tab();
    check(document.activeElement === length, 'Tab did not reach the slider');
  },
};

/** Labs only: `variant="neon"` draws the night track, tone fill and tone nameplate. */
export const LabsNeon: Story = {
  name: 'Labs (neon)',
  render: () => (
    <View className="gap-5">
      {PRESETS.map((d, i) => (
        <LiveSlider key={d} variant="neon" preset={d} label={`${PRESET_NAME[d]} volume`} value={0.25 + i * 0.2} onValueChange={() => {}} />
      ))}
      <Slider variant="neon" label="Locked" value={0.8} onValueChange={() => {}} disabled />
    </View>
  ),
};
