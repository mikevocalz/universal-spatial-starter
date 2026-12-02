import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { Heading } from './html';
import { notify, Toaster } from './notify';
import { Text } from './Text';
import { Toast } from './Toast';
import { ToastCard } from './ToastCard';
import { View } from './tw';
import { PRESET_NAME, PRESETS } from './elements/tones';

const meta = {
  title: 'UI/Toast',
  component: Toast,
  parameters: {
    docs: { description: { component: 'Toasts and the sonner neon variant. NeonBlade: Neon Modal (neon-modal), toast pattern.' } },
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

/** The neon storefront card: what `notify.*(title, { variant: 'neon', preset })` shows. */
export const Neon: Story = {
  name: 'Neon card (NeonBlade: Neon Modal)',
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
      <Heading level={2} className="font-display text-lg text-ink-50">{title}</Heading>
      <View className="flex-row flex-wrap gap-3">{children}</View>
    </View>
  );
}

/**
 * Real sonner toasts. Each button calls `notify` with `variant: 'neon'`; the
 * Toaster below is the same one the app mounts at its root.
 */
export const LiveNeonToasts: Story = {
  name: 'Live neon toasts (sonner)',
  render: () => (
    <View className="min-h-screen gap-8 bg-ink-950 p-6">
      <Toaster />
      <Text className="max-w-xl text-silver-300">
        Each button fires a real sonner toast through notify, with variant neon and the preset you pick.
      </Text>
      <Row title="One per preset">
        {PRESETS.map((preset) => (
          <Button
            key={preset}
            cut
            preset={preset}
            title={PRESET_NAME[preset]}
            onPress={() =>
              notify.info(`Entering ${PRESET_NAME[preset]}`, {
                variant: 'neon',
                preset,
                description: 'Your designer joins in two minutes.',
              })
            }
          />
        ))}
      </Row>
      <Row title="Every status">
        <Button variant="outline" title="Success" onPress={() => notify.success('Sofa held', { variant: 'neon', preset: 'clay', description: 'The sofa is held at this price until Friday.' })} />
        <Button variant="outline" title="Warning" onPress={() => notify.warning('Low signal', { variant: 'neon', preset: 'cobalt', description: 'Scores will sync when you are back above ground.' })} />
        <Button variant="outline" title="Error" onPress={() => notify.error('Hold failed', { variant: 'neon', preset: 'amber', description: 'The last one just sold. Try another finish.' })} />
        <Button
          variant="outline"
          title="Loading, then done"
          onPress={() => {
            const id = notify.loading('Saving your route', { variant: 'neon', preset: 'azure' });
            setTimeout(() => notify.success('Route saved', { id, variant: 'neon', preset: 'azure' }), 1800);
          }}
        />
        <Button
          variant="outline"
          title="With an action"
          onPress={() =>
            notify.info('Back in stock', {
              variant: 'neon',
              preset: 'amber',
              description: 'Near Bryant Park.',
              action: { label: 'Track', onPress: () => notify.success('Tracking', { variant: 'neon', preset: 'amber' }) },
            })
          }
        />
        <Button variant="ghost" title="Dismiss all" onPress={() => notify.dismiss()} />
      </Row>
    </View>
  ),
};

/**
 * `notify.modal(...)`: a centred neon facade through the same sonner system.
 * It traps focus, closes on Escape, on the scrim and on the close control,
 * and every action closes it after running.
 */
export const LiveNeonModal: Story = {
  name: 'Live neon modal (notify.modal)',
  render: () => (
    <View className="min-h-screen gap-8 bg-ink-950 p-6">
      <Toaster />
      <Text className="max-w-xl text-silver-300">
        notify.modal opens a building-facade modal on the sonner modal toaster. Press Escape, the scrim or the close control to close it.
      </Text>
      <Row title="Open a modal">
        <Button
          cut
          preset="clay"
          title="Hold this sofa"
          onPress={() =>
            notify.modal({
              preset: 'clay',
              label: 'Living room, north wall',
              title: 'Hold this sofa?',
              description: 'The sofa is held at this price until Friday.',
              actions: [
                { label: 'Not now' },
                { label: 'Hold sofa', onPress: () => { notify.success('Sofa held', { variant: 'neon', preset: 'clay' }); } },
              ],
            })
          }
        />
        {PRESETS.filter((d) => d !== 'clay').map((preset) => (
          <Button
            key={preset}
            variant="outline"
            title={`${PRESET_NAME[preset]} facade`}
            onPress={() =>
              notify.modal({
                preset,
                title: `Enter ${PRESET_NAME[preset]}`,
                description: 'Your designer joins in two minutes.',
                borderBeam: true,
                actions: [{ label: 'Stay here' }, { label: 'Go' }],
              })
            }
          />
        ))}
        <Button
          variant="outline"
          title="Long care guide (scrolls)"
          onPress={() =>
            notify.modal({
              preset: 'cobalt',
              size: 'lg',
              label: 'Care guide',
              title: 'Before you play',
              dividers: true,
              scrollableBody: true,
              body: (
                <View className="gap-3">
                  {Array.from({ length: 14 }, (_, i) => (
                    <Text key={i} className="text-silver-200">
                      {`Care step ${i + 1}. Dust with a dry cloth, keep the piece out of direct sun, and blot spills at once.`}
                    </Text>
                  ))}
                </View>
              ),
              actions: [{ label: 'Got it' }],
            })
          }
        />
        <Button
          variant="outline"
          title="Kit look (variant default)"
          onPress={() =>
            notify.modal({
              variant: 'default',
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
 * Every ToastCard variant: info, success, warning, error and loading, plus
 * one with an action and a dismiss control. A toast has no empty state.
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
