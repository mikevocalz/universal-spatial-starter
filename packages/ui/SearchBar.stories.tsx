import type { Meta, StoryObj } from '@storybook/react-vite';
import { SearchBar } from './SearchBar';
import { View } from './tw';
import { Text } from './Text';
import { create } from 'zustand';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';

const meta = {
  title: 'UI/SearchBar',
  component: SearchBar,
  args: { value: '', onChangeText: () => {}, placeholder: 'Search…' },
  argTypes: {
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
  decorators: [(S) => <View className="max-w-content-form p-4"><S /></View>],
} satisfies Meta<typeof SearchBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const WithQuery: Story = { args: { value: 'Design system' } };
export const Sized: Story = {
  render: (args) => (
    <View>
      <SearchBar {...args} value="Order My Steps" />
    </View>
  ),
};

// Story state — zustand always (repo rule).
const useDebounceStory = create<{
  query: string; deliveries: number; setQuery: (q: string) => void;
}>((set) => ({
  query: '', deliveries: 0,
  setQuery: (query) => set((s) => ({ query, deliveries: s.deliveries + 1 })),
}));

export const Debounced: Story = {
  render: function Render() {
    const { query, deliveries, setQuery } = useDebounceStory();
    return (
      <View className="gap-3">
        <SearchBar value={query} onChangeText={setQuery} debounceMs={400} placeholder="Type fast…" />
        <Text variant="caption" tone="muted">
          Upstream received: “{query}” ({deliveries} deliveries — 400ms debounce via @tanstack/react-pacer)
        </Text>
      </View>
    );
  },
};

/** Preset showcase. */
export const Presets: Story = {
  render: () => (
    <View className="gap-4">
      {PRESETS.map((d) => (
        <SearchBar key={d} preset={d} value={d === 'clay' ? 'Walnut' : ''} onChangeText={() => {}} placeholder={`Search ${PRESET_NAME[d]}`} />
      ))}
    </View>
  ),
};
