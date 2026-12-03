import type { Meta, StoryObj } from '@storybook/react-vite';
import { NotificationPreview } from './NotificationPreview';
import { View } from './tw';

const meta = {
  title: 'UI/NotificationPreview',
  component: NotificationPreview,
  args: {
    appName: 'Starter',
    title: 'Your export is ready',
    body: "Open the app whenever you're ready.",
    time: 'now',
    accessibilityLabel: 'Example notification from Starter: Your export is ready.',
  },
} satisfies Meta<typeof NotificationPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A typical OS notification banner preview. */
export const Default: Story = {
  render: (args) => (
    <View className="p-4">
      <NotificationPreview {...args} />
    </View>
  ),
};

/** The body clamps to two lines to preserve the banner shape. */
export const LongBody: Story = {
  args: {
    body:
      "Open the app whenever you're ready. Your export stays available until you get there — no hurry, it waits for you either way.",
  },
  render: (args) => (
    <View className="p-4">
      <NotificationPreview {...args} />
    </View>
  ),
};

/** Inside a night scope the banner takes the dark tokens, as the system's dark banners do. */
export const Dark: Story = {
  render: (args) => (
    <View className="scheme-dark bg-bg p-4">
      <NotificationPreview {...args} />
    </View>
  ),
};

/**
 * Default at the media radius, a two-line clamp, and the labs-only square
 * banner. A notification preview is static: no loading, empty or error state.
 */
export const States: Story = {
  render: (args) => (
    <View className="max-w-md gap-4 p-4">
      <NotificationPreview {...args} />
      <NotificationPreview {...args} title="Your swatches shipped" body="Five fabric samples are on their way and arrive in two working days." />
      <NotificationPreview {...args} rounded={false} title="Labs only" body="rounded={false}: the square banner." />
    </View>
  ),
};
