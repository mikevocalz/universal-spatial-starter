import type { Meta, StoryObj } from '@storybook/react-vite';
import { BottomSheet, SheetSurface } from './BottomSheet';
import { Button } from './Button';
import { Text, View } from './tw';
import { PRESETS, PRESET_NAME } from './preset/presets';
import { useInstanceStore, useStore } from './use-instance-store';

const meta = {
  title: 'UI/BottomSheet',
  component: BottomSheet,
  args: {
    open: true,
    onClose: () => {},
    closeLabel: 'Close session details',
    title: 'Session details',
    children: null,
  },
} satisfies Meta<typeof BottomSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Opens on load and closes for real: the close control, the scrim, Escape,
 * a drag down and the Android back button all call onClose, which flips the
 * story's own `open`. The sheet is fully controlled, so a pinned
 * `open: true` with a no-op onClose would never close.
 */
export const Open: Story = {
  args: {
    children: <Text className="text-base text-text-muted">Everything you need for the session, in one place.</Text>,
  },
  render: function Render(args) {
    const store = useInstanceStore(() => ({ open: args.open }));
    const open = useStore(store, (s) => s.open);
    return (
      <View className="items-start p-6">
        <Button title="Open sheet" onPress={() => store.setState({ open: true })} />
        <BottomSheet
          {...args}
          open={open}
          onClose={() => {
            args.onClose();
            store.setState({ open: false });
          }}
        />
      </View>
    );
  },
};

/** No props beyond a title: the page face, a raised panel on the semantic tokens. */
export const Surface: Story = {
  render: () => (
    <SheetSurface title="Session details" onClose={() => {}} closeLabel="Close session details">
      <Text className="text-base text-text-muted">
        Everything you need for the session, in one place.
      </Text>
      <Button title="I&apos;ll be there" fullWidth className="mt-4" onPress={() => {}} />
    </SheetSurface>
  ),
};

export const SurfaceWithoutTitle: Story = {
  render: () => (
    <SheetSurface>
      <Text className="text-base text-text">Share this concert with a friend.</Text>
    </SheetSurface>
  ),
};

/** Labs only: `scheme="night"`, the night facade with its tone cornice, in each preset. */
export const Presets: Story = {
  render: () => (
    <View className="gap-6 md:flex-row md:flex-wrap">
      {PRESETS.map((d) => (
        <View key={d} className="h-56 md:w-96">
          <SheetSurface scheme="night" title={`${PRESET_NAME[d]} booking`} preset={d} onClose={() => {}} closeLabel="Close booking">
            <Text className="text-base text-text-muted">Pick a time and a room.</Text>
          </SheetSurface>
        </View>
      ))}
    </View>
  ),
};

/**
 * `scheme="system"`, the default, spelled out: the face follows the page,
 * raised white in the light scheme and the dark raised step after dark. The
 * close label comes from the caller.
 */
export const SystemScheme: Story = {
  render: () => (
    <View className="h-72 max-w-content-form">
      <SheetSurface scheme="system" title="Session reminders" onClose={() => {}} closeLabel="Close session reminders">
        <Text className="text-base text-text-muted">Get a reminder an hour before the session starts.</Text>
        <Button title="Turn on" fullWidth className="mt-4" onPress={() => {}} />
      </SheetSurface>
    </View>
  ),
};

/**
 * The surface inline on the default page face: populated with an action,
 * and a long body that scrolls. The large-surface radius caps the top
 * corners. A sheet has no loading, empty or error state of its own.
 */
export const States: Story = {
  render: () => (
    <View className="gap-6 p-4 lg:flex-row lg:items-start">
      <View className="h-80 lg:w-96">
        <SheetSurface title="Delivery" onClose={() => {}} closeLabel="Close delivery">
          <Text className="text-base text-text-muted">White-glove delivery to the room of your choice, in a two-hour window.</Text>
          <Button title="Choose a window" fullWidth className="mt-4" onPress={() => {}} />
        </SheetSurface>
      </View>
      <View className="h-80 lg:w-96">
        <SheetSurface title="Care notes" onClose={() => {}} closeLabel="Close care notes">
          {['Vacuum bouclé weekly on low suction.', 'Blot spills; never rub.', 'Turn cushions every month.', 'Keep out of direct afternoon sun.', 'Oak base: a dry cloth only.', 'Book a clean after a year.'].map((line) => (
            <Text key={line} className="py-1 text-base text-text">{line}</Text>
          ))}
        </SheetSurface>
      </View>
    </View>
  ),
};
