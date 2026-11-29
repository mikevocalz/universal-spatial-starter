import type { Meta, StoryObj } from '@storybook/react-vite';
import { Dialog, DialogCard } from './Dialog';
import { Button } from './Button';
import { View } from './tw';
import { Text } from './Text';
import { useInstanceStore, useStore } from './use-instance-store';

const meta = {
  title: 'UI/Dialog',
  component: Dialog,
  parameters: {
    docs: { description: { component: 'Dialog and the neon building-facade modal. NeonBlade: Neon Modal (neon-modal).' } },
  },
  args: {
    open: true,
    onClose: () => {},
    title: 'Discard changes?',
    description: 'Your edits have not been saved yet.',
  },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Opens on load and closes for real: the close control, the scrim, Escape
 * and the Android back button all call onClose, which flips the story's own
 * `open`. A Dialog is fully controlled, so a story that pins `open: true`
 * with a no-op onClose can never close.
 */
export const Open: Story = {
  render: function Render(args) {
    const store = useInstanceStore(() => ({ open: args.open }));
    const open = useStore(store, (s) => s.open);
    return (
      <View className="items-start p-6">
        <Button title="Open dialog" onPress={() => store.setState({ open: true })} />
        <Dialog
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

export const Surface: Story = {
  render: () => (
    <DialogCard
      title="Discard changes?"
      description="Your edits have not been saved yet."
      actions={
        <>
          <Button title="Stay" variant="ghost" onPress={() => {}} />
          <Button title="Leave" variant="danger" onPress={() => {}} />
        </>
      }
    />
  ),
};

export const SurfaceWithoutActions: Story = {
  render: () => (
    <DialogCard
      title="You&apos;re all set"
      description="Your voice part has been updated to Alto."
    />
  ),
};

/** The neon variant: a building facade with a cornice, a sign band and a stoop. */
export const Neon: Story = {
  name: 'Neon (NeonBlade: Neon Modal)',
  args: { variant: 'neon', preset: 'amber', size: 'md', footerAlign: 'right', animation: 'scale', glow: true, dividers: false, borderBeam: true, beamSpeed: 3 },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'neon'] },
    preset: { control: 'inline-radio', options: ['cobalt', 'amber', 'clay', 'azure'] },
    size: { control: 'inline-radio', options: ['xs', 'sm', 'md', 'lg', 'xl', 'full'] },
    footerAlign: { control: 'inline-radio', options: ['left', 'center', 'right', 'between'] },
    animation: { control: 'inline-radio', options: ['scale', 'slide', 'none'] },
    dividers: { control: 'boolean' },
    borderBeam: { control: 'boolean' },
    beamSpeed: { control: { type: 'range', min: 1, max: 8, step: 0.5 } },
    beamLength: { control: { type: 'range', min: 1, max: 4, step: 1 } },
    glowIntensity: { control: 'inline-radio', options: ['none', 'low', 'medium', 'high'] },
    bgColor: { control: 'color' },
  },
  render: (args) => (
    <View className="p-4">
      <DialogCard
        {...args}
        title="Hold this sofa?"
        label="Living room, north wall"
        description="The sofa is held at this price until Friday."
        onClose={() => {}}
        actions={
          <>
            <Button title="Not now" variant="ghost" onPress={() => {}} />
            <Button title="Hold sofa" onPress={() => {}} />
          </>
        }
      />
    </View>
  ),
};

/** One facade per preset. */
export const NeonPresets: Story = {
  render: () => (
    <View className="gap-8 p-4 lg:flex-row lg:flex-wrap">
      {(['cobalt', 'amber', 'clay', 'azure'] as const).map((preset) => (
        <View key={preset} className="lg:grow lg:basis-[40%]">
          <DialogCard
            variant="neon"
            preset={preset}
            size="sm"
            title={`Enter ${preset === 'azure' ? 'Azure' : preset[0]!.toUpperCase() + preset.slice(1)}`}
            description="Your designer joins in two minutes."
            actions={<Button title="Go" onPress={() => {}} />}
          />
        </View>
      ))}
    </View>
  ),
};

/**
 * `<Dialog variant="neon">`, declarative: the button flips `open`. The modal
 * portals to the page, traps focus, closes on Escape and on the scrim.
 */
export const NeonModalOpen: Story = {
  name: 'Open neon modal (declarative)',
  args: { variant: 'neon', preset: 'cobalt', backdropBlur: true, backdropOverlay: true, closeOnBackdrop: true, closeOnEscape: true },
  argTypes: {
    preset: { control: 'inline-radio', options: ['cobalt', 'amber', 'clay', 'azure'] },
  },
  render: function Render(args) {
    const store = useInstanceStore(() => ({ open: false }));
    const open = useStore(store, (s) => s.open);
    const close = () => store.setState({ open: false });
    return (
      <View className="min-h-screen items-start gap-4 bg-ink-950 p-6">
        <Text className="text-silver-300">Opens the same facade as notify.modal, rendered by a Dialog you control.</Text>
        <Button variant="cornerCut" preset={args.preset} title="Open neon modal" onPress={() => store.setState({ open: true })} />
        <Dialog
          {...args}
          open={open}
          onClose={close}
          variant="neon"
          label="Wall St and Broad"
          title="Share this room with your designer?"
          description="They can move pieces, swap fabrics and leave notes on every item."
          dividers
          borderBeam
          actions={
            <>
              <Button title="Not now" variant="ghost" onPress={close} />
              <Button title="Share room" variant="cornerCut" preset={args.preset} onPress={close} />
            </>
          }
        />
      </View>
    );
  },
};
