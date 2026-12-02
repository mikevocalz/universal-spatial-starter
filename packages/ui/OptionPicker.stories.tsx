import type { Meta, StoryObj } from '@storybook/react-vite';
import { create } from 'zustand';
import { OptionPicker, type PickerOption } from './OptionPicker';
import { View } from './tw';
import { check } from './story-assert';

// Story state: zustand, as everywhere in the repo.
const useReason = create<{ value?: string; set: (value: string) => void }>((set) => ({ set: (value) => set({ value }) }));
const useFinish = create<{ value: string; set: (value: string) => void }>((set) => ({ value: 'oak', set: (value) => set({ value }) }));

// Return reasons: six at most, the last one open (docs/design/mobbin/returns.md).
const REASONS: PickerOption[] = [
  { value: 'size', label: 'It does not fit the room' },
  { value: 'colour', label: 'The colour is not what I expected' },
  { value: 'damaged', label: 'It arrived damaged' },
  { value: 'late', label: 'It arrived too late' },
  { value: 'changed', label: 'I changed my mind' },
  { value: 'other', label: 'Something else' },
];

const FINISH = (token: string) => <View className={`h-full w-full ${token}`} />;

// Finishes as cards with a line each and the price difference (docs/design/mobbin/configurator.md).
const FINISHES: PickerOption[] = [
  { value: 'oak', label: 'Natural oak', description: 'Oiled, shows the grain', detail: 'Included', preview: FINISH('bg-surface-sunken') },
  { value: 'walnut', label: 'Walnut', description: 'Darker, warmer, ages lighter', detail: '+ $240', preview: FINISH('bg-text-secondary') },
  { value: 'ash', label: 'Black ash', description: 'Stained, the grain stays visible', detail: '+ $180', preview: FINISH('bg-text') },
  { value: 'elm', label: 'Elm', description: 'Back in spring', disabled: true, preview: FINISH('bg-border') },
];

const meta = {
  title: 'UI/OptionPicker',
  component: OptionPicker,
  args: { label: 'Why are you returning it?', options: REASONS, onValueChange: () => {} },
} satisfies Meta<typeof OptionPicker>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Rows: the return reason, nothing chosen yet. */
export const List: Story = {
  render: function Render(args) {
    const { value, set } = useReason();
    return (
      <View className="max-w-content-form bg-bg p-6">
        <OptionPicker {...args} value={value} onValueChange={set} hint="Pick the closest one. You can add a note next." />
      </View>
    );
  },
};

/** Cards: finishes with a swatch, one line and the price difference. */
export const Cards: Story = {
  args: { label: 'Finish', options: FINISHES, layout: 'cards' },
  render: function Render(args) {
    const { value, set } = useFinish();
    return (
      <View className="max-w-content bg-bg p-6">
        <OptionPicker {...args} value={value} onValueChange={set} />
      </View>
    );
  },
};

/** Chosen, error and disabled side by side. */
export const States: Story = {
  render: (args) => (
    <View className="max-w-content-form gap-8 bg-bg p-6">
      <OptionPicker {...args} label="Chosen" value="damaged" options={REASONS.slice(0, 3)} />
      <OptionPicker {...args} label="Error" options={REASONS.slice(0, 3)} error="Choose a reason to continue." />
      <OptionPicker {...args} label="Unavailable" value="size" options={REASONS.slice(0, 3)} disabled />
    </View>
  ),
};

/** Keyboard: only the chosen option is a Tab stop; arrows move and choose. */
export const Keyboard: Story = {
  render: function Render(args) {
    const { value, set } = useFinish();
    return (
      <View className="max-w-content bg-bg p-6">
        <OptionPicker {...args} label="Finish" layout="cards" options={FINISHES} value={value} onValueChange={set} />
      </View>
    );
  },
  play: async ({ canvasElement }) => {
    const radios = Array.from(canvasElement.querySelectorAll<HTMLElement>('[role="radio"]'));
    check(radios.length === 4, `expected 4 radios, found ${radios.length}`);
    check(radios.filter((r) => r.tabIndex === 0).length === 1, 'exactly one option is a Tab stop');
    const chosen = radios.find((r) => r.getAttribute('aria-checked') === 'true');
    check(chosen, 'no option is checked');
    chosen.focus();
    chosen.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    check(radios[1]?.getAttribute('aria-checked') === 'true', 'ArrowRight did not choose the next option');
    check(getComputedStyle(radios[0]!).borderTopLeftRadius === '8px', 'options are not on the control radius');
  },
};
