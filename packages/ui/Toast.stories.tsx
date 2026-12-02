import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { Heading } from './html';
import { notify, Toaster } from './notify';
import { Text } from './Text';
import { Toast } from './Toast';
import { ToastCard } from './ToastCard';
import { View } from './tw';

const meta = {
  title: 'UI/Toast',
  component: Toast,
  parameters: {
    docs: { description: { component: 'Toasts on the ATELIER face, and the neon card for the labs routes.' } },
  },
  args: { title: 'Downloaded', description: 'Total Praise · Alto part is available offline.' },
} satisfies Meta<typeof Toast>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Variants: Story = {
  render: () => (
    <View className="max-w-content-form gap-3 p-4">
      <Toast variant="info" title="Update available" description="A new version is ready to install." />
      <Toast variant="success" title="RSVP saved" />
      <Toast variant="error" title="Upload failed" description="Check your connection and retry." />
    </View>
  ),
};

/** Labs only: `appearance="neon"`, the night storefront card, in each preset. */
export const Neon: Story = {
  name: 'Labs: neon card (NeonBlade: Neon Modal)',
  args: { appearance: 'neon', preset: 'amber', variant: 'info' },
  argTypes: {
    appearance: { control: 'inline-radio', options: ['default', 'neon'] },
    preset: { control: 'inline-radio', options: ['cobalt', 'amber', 'clay', 'azure'] },
    variant: { control: 'inline-radio', options: ['info', 'success', 'error'] },
  },
  render: (args) => (
    <View className="max-w-content-form gap-4 p-4">
      <Toast {...args} />
      <Toast appearance="neon" preset="cobalt" variant="success" title="Consultation booked" description="Video call with your designer, Friday 7:30." />
      <Toast appearance="neon" preset="clay" variant="error" title="Upload failed" description="Check your connection and try again." />
      <Toast appearance="neon" preset="azure" title="New collection" description="Travertine Studio is in the showroom." />
    </View>
  ),
};

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-3">
      <Heading level={2} className="font-display text-lg text-text">{title}</Heading>
      <View className="flex-row flex-wrap gap-3">{children}</View>
    </View>
  );
}

/** Real sonner toasts through `notify`, on the default face; the Toaster below is the one the app mounts at its root. */
export const LiveToasts: Story = {
  name: 'Live toasts (sonner)',
  render: () => (
    <View className="min-h-screen gap-8 bg-bg p-6">
      <Toaster />
      <Text tone="muted" className="max-w-xl">Each button fires a real sonner toast through notify.</Text>
      <Row title="Every status">
        <Button variant="outline" title="Info" onPress={() => notify.info('Swatches requested', { description: 'They ship in two working days.' })} />
        <Button variant="outline" title="Success" onPress={() => notify.success('Sofa held', { description: 'The sofa is held at this price until Friday.' })} />
        <Button variant="outline" title="Warning" onPress={() => notify.warning('Low stock', { description: 'Two left in natural oak.' })} />
        <Button variant="outline" title="Error" onPress={() => notify.error('Hold failed', { description: 'The last one just sold. Try another finish.' })} />
        <Button
          variant="outline"
          title="Loading, then done"
          onPress={() => {
            const id = notify.loading('Saving your room');
            setTimeout(() => notify.success('Room saved', { id }), 1800);
          }}
        />
        <Button
          variant="outline"
          title="With an action"
          onPress={() => notify.info('Back in stock', { description: 'Arc sofa in sage wool.', action: { label: 'View', onPress: () => {} } })}
        />
        <Button variant="ghost" title="Dismiss all" onPress={() => notify.dismiss()} />
      </Row>
    </View>
  ),
};

/**
 * `notify.modal(...)`: a centred dialog through the same sonner system, on
 * the default face. It traps focus, closes on Escape, on the scrim and on
 * the close control, and every action closes it after running.
 */
export const LiveModal: Story = {
  name: 'Live modal (notify.modal)',
  render: () => (
    <View className="min-h-screen gap-8 bg-bg p-6">
      <Toaster />
      <Text tone="muted" className="max-w-xl">Press Escape, the scrim or the close control to close it.</Text>
      <Row title="Open a modal">
        <Button
          title="Hold this sofa"
          onPress={() =>
            notify.modal({
              label: 'Living room, north wall',
              title: 'Hold this sofa?',
              description: 'The sofa is held at this price until Friday.',
              actions: [{ label: 'Not now' }, { label: 'Hold sofa', onPress: () => { notify.success('Sofa held'); } }],
            })
          }
        />
        <Button
          variant="outline"
          title="Long care guide (scrolls)"
          onPress={() =>
            notify.modal({
              size: 'lg',
              label: 'Care guide',
              title: 'Caring for bouclé',
              dividers: true,
              scrollableBody: true,
              body: (
                <View className="gap-3">
                  {Array.from({ length: 14 }, (_, i) => (
                    <Text key={i}>{`Care step ${i + 1}. Dust with a dry cloth, keep the piece out of direct sun, and blot spills at once.`}</Text>
                  ))}
                </View>
              ),
              actions: [{ label: 'Got it' }],
            })
          }
        />
        <Button
          variant="outline"
          title="Discard changes"
          onPress={() =>
            notify.modal({
              title: 'Discard changes?',
              description: 'Your edits have not been saved yet.',
              actions: [{ label: 'Stay' }, { label: 'Leave', destructive: true }],
            })
          }
        />
      </Row>
    </View>
  ),
};

/**
 * Every ToastCard variant on the default face: info, success, warning, error
 * and loading, plus one with an action and a dismiss control. A toast has no empty state.
 */
export const States: Story = {
  render: () => (
    <View className="max-w-content-form gap-3 p-4">
      <ToastCard variant="info" title="Swatches requested" description="They ship in two working days." />
      <ToastCard variant="success" title="Added to bag" description="Arc sofa, sage wool." />
      <ToastCard variant="warning" title="Low stock" description="Two left in natural oak." />
      <ToastCard variant="error" title="Payment declined" description="Try another card or contact your bank." />
      <ToastCard variant="loading" title="Saving your room" />
      <ToastCard variant="success" title="Removed from wishlist" action={{ label: 'Undo', onPress: () => {} }} onDismiss={() => {}} />
    </View>
  ),
};
