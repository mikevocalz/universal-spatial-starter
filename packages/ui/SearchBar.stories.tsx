import type { Meta, StoryObj } from '@storybook/react-vite';
import { SearchBar } from './SearchBar';
import { View } from './tw';
import { Text } from './Text';
import { create } from 'zustand';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { check } from './story-assert';

const meta = {
  title: 'UI/SearchBar',
  component: SearchBar,
  args: { value: '', onChangeText: () => {}, placeholder: 'Search…' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'neon'] },
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
  },
  decorators: [(S) => <View className="max-w-content-form p-4"><S /></View>],
} satisfies Meta<typeof SearchBar>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The kit field with the magnifier inside its leading edge. */
export const Empty: Story = {};
/** With a query the 44px clear button appears inside the trailing edge. */
export const WithQuery: Story = { args: { value: 'Walnut side table' } };

/** Empty and with a query, side by side. */
export const States: Story = {
  render: () => (
    <View className="gap-4">
      <SearchBar value="" onChangeText={() => {}} placeholder="Search the catalogue" />
      <SearchBar value="Linen throw" onChangeText={() => {}} placeholder="Search the catalogue" />
    </View>
  ),
  /** Browser check: a search landmark around a named searchbox, and a named clear button only when there is text. */
  play: async ({ canvas }) => {
    check(canvas.getAllByRole('search').length === 2, 'each bar is not a search landmark');
    check(canvas.getAllByRole('searchbox', { name: 'Search' }).length === 2, 'the searchbox lost its name');
    check(canvas.getAllByRole('button', { name: 'Clear search' }).length === 1, 'clear shows without a query, or is missing with one');
  },
};

/** Keyboard focus: Tab lands in the field and its edge takes the `focus` colour. */
export const Focus: Story = {
  args: { value: 'Oak' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    check(document.activeElement === canvas.getByRole('searchbox'), 'Tab did not reach the searchbox');
    await userEvent.tab();
    check(document.activeElement === canvas.getByRole('button', { name: 'Clear search' }), 'Tab did not reach the clear button');
  },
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
          Upstream received: “{query}” ({deliveries} deliveries, 400ms debounce)
        </Text>
      </View>
    );
  },
};

/** The public styled field still merges caller classes against its defaults. */
export const ClassOverrides: Story = {
  args: { className: 'static' },
  play: async ({ canvas }) => {
    const root = canvas.getByRole('search');
    check(root.classList.contains('static') && !root.classList.contains('relative'), 'the caller’s positioning override did not win');
  },
};

/** Labs only: `variant="neon"` draws the tone tile and night well; `tone`, `preset` and `rounded` apply here. */
export const LabsNeon: Story = {
  name: 'Labs (neon)',
  render: () => (
    <View className="gap-4">
      {PRESETS.map((d) => (
        <SearchBar key={d} variant="neon" preset={d} value={d === 'clay' ? 'Walnut' : ''} onChangeText={() => {}} placeholder={`Search ${PRESET_NAME[d]}`} />
      ))}
      <SearchBar variant="neon" rounded={false} tone="leaf" value="" onChangeText={() => {}} placeholder="Square well" />
    </View>
  ),
};
