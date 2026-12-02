import type { Meta, StoryObj } from '@storybook/react-vite';
import { Dialog, DialogCard } from './Dialog';
import { Button } from './Button';
import { View } from './tw';
import { Text } from './Text';
import { useInstanceStore, useStore } from './use-instance-store';
import { check, until } from './story-assert';

const meta = {
  title: 'UI/Dialog',
  component: Dialog,
  parameters: {
    docs: { description: { component: 'Dialog on the ATELIER face, and the neon building facade for the labs routes.' } },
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

/**
 * Browser check (storybook vitest): the web Dialog is a real `<dialog>`
 * opened with showModal(), the card does not nest a second dialog role, and
 * a close request (the `cancel` event the browser fires on Escape) closes it
 * and returns focus to the opener. The test dispatches `cancel` itself:
 * synthetic key events do not make a browser fire it.
 */
export const ModalRoundTrip: Story = {
  args: { open: false },
  render: Open.render,
  play: async ({ canvas, userEvent }) => {
    const opener = canvas.getByRole('button', { name: 'Open dialog' });
    await userEvent.click(opener);
    const dialog = await canvas.findByRole('dialog', { name: 'Discard changes?' });
    check(dialog instanceof HTMLDialogElement, `expected <dialog>, got <${dialog.tagName.toLowerCase()}>`);
    check(dialog.matches(':modal'), 'dialog is not modal (showModal was not used)');
    check(dialog.querySelector('[role="dialog"]') === null, 'the card nests a second role="dialog"');
    check(dialog.contains(document.activeElement), 'focus did not move into the dialog');
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    await until(() => canvas.queryByRole('dialog') === null, 'cancel did not close the dialog');
    check(document.activeElement === opener, 'focus did not return to the opener');

    await userEvent.click(opener);
    const open = await canvas.findByRole('dialog', { name: 'Discard changes?' });
    check(open instanceof HTMLDialogElement, 'the reopened dialog is not a <dialog>');
    const scrim = open.querySelector<HTMLElement>('[aria-hidden="true"]');
    check(scrim, 'no scrim');
    // A press that starts on the card and ends on the scrim keeps it open.
    const title = open.querySelector<HTMLElement>('h2');
    check(title, 'no title heading');
    await userEvent.pointer([{ keys: '[MouseLeft>]', target: title }, { target: scrim }, { keys: '[/MouseLeft]', target: scrim }]);
    check(open.isConnected && open.open, 'a drag from the card onto the scrim closed the dialog');
    await userEvent.click(scrim);
    await until(() => canvas.queryByRole('dialog') === null, 'a scrim click did not close the dialog');

    await userEvent.click(opener);
    const again = await canvas.findByRole('dialog', { name: 'Discard changes?' });
    const close = again.querySelector<HTMLElement>('[aria-label="Close"]');
    check(close, 'no close control in the header');
    await userEvent.click(close);
    await until(() => canvas.queryByRole('dialog') === null, 'the close control did not close the dialog');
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
          <Button title="Leave" destructive onPress={() => {}} />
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

/**
 * Labs only: `variant="neon"`, the night building facade with a cornice, a
 * sign band and a stoop, in each preset (the first with the border beam), and
 * `rounded={false}`, the square facade with the overhanging cornice.
 */
export const LabsNeon: Story = {
  name: 'Labs: neon facade (NeonBlade: Neon Modal)',
  render: () => (
    <View className="gap-8 p-4 lg:flex-row lg:flex-wrap">
      {(['cobalt', 'amber', 'clay', 'azure'] as const).map((preset, i) => (
        <View key={preset} className="lg:grow lg:basis-[40%]">
          <DialogCard
            variant="neon"
            preset={preset}
            size="sm"
            borderBeam={i === 0}
            label="Living room, north wall"
            title="Hold this sofa?"
            description="The sofa is held at this price until Friday."
            onClose={() => {}}
            actions={<Button title="Hold sofa" cut preset={preset} onPress={() => {}} />}
          />
        </View>
      ))}
      <View className="lg:grow lg:basis-[40%]">
        <DialogCard variant="neon" size="sm" rounded={false} title="Square facade" description="rounded={false}: the overhanging cornice." />
      </View>
    </View>
  ),
};

/**
 * The default surface inline: with actions, without, and with a scrollable
 * body that holds a long list. Dialog has no
 * loading, empty or error state of its own; ConfirmDestructive shows the
 * pending and error states of a confirm.
 */
export const States: Story = {
  render: () => (
    <View className="gap-8 p-4 lg:flex-row lg:flex-wrap lg:items-start">
      <DialogCard
        size="sm"
        title="Hold this sofa?"
        description="The sofa is held at this price until Friday."
        onClose={() => {}}
        actions={
          <>
            <Button title="Not now" variant="ghost" onPress={() => {}} />
            <Button title="Hold sofa" onPress={() => {}} />
          </>
        }
      />
      <DialogCard size="sm" title="Sample sent" description="Five fabric swatches are on their way." />
      <DialogCard size="sm" title="Care notes" scrollableBody onClose={() => {}}>
        <View className="gap-2">
          {['Vacuum bouclé weekly on low suction.', 'Blot spills; never rub.', 'Turn cushions every month.', 'Keep out of direct afternoon sun.', 'Oak base: a dry cloth only.'].map((line) => (
            <Text key={line} className="text-text-secondary">{line}</Text>
          ))}
        </View>
      </DialogCard>
    </View>
  ),
};
