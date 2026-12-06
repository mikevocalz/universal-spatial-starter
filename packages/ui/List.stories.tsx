import type { Meta, StoryObj } from '@storybook/react-vite';
import { List, ListItem } from './List';
import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { View } from './tw';
import { PRESETS, PRESET_NAME } from './preset/presets';

const meta = {
  parameters: { a11y: { test: 'error' } },
  title: 'UI/List',
  component: List,
  args: { children: null },
} satisfies Meta<typeof List>;
export default meta;
type Story = StoryObj<typeof meta>;

/** No props: the raised panel on the page tokens. Hover sinks a row; Daniel is `selected` (accent tint). */
export const Roster: Story = {
  argTypes: { preset: { control: 'inline-radio', options: PRESETS } },
  render: (args) => (
    <View className="max-w-content-form p-4">
      <List preset={args.preset}>
        <ListItem
          leading={<Avatar name="Maya Rodriguez" size="sm" />}
          trailing={<Badge label="Owner" tone="primary" />}
          supportingText="Soprano · joined 2019"
          onPress={() => {}}
        >
          Maya Rodriguez
        </ListItem>
        <ListItem
          leading={<Avatar name="Daniel Okafor" size="sm" />}
          trailing={<Badge label="Admin" tone="accent" />}
          supportingText="Tenor · joined 2021"
          selected
          onPress={() => {}}
        >
          Daniel Okafor
        </ListItem>
        <ListItem
          leading={<Avatar name="Priya Raman" size="sm" />}
          trailing={<Badge label="Invited" tone="neutral" />}
          supportingText="Alto"
        >
          Priya Raman
        </ListItem>
      </List>
    </View>
  ),
};

export const PlainRows: Story = {
  render: () => (
    <View className="max-w-content-form p-4">
      <List>
        <ListItem supportingText="9:00 AM · Main hall">Tuesday standup</ListItem>
        <ListItem supportingText="6:30 PM · Rehearsal room">Sectional practice</ListItem>
        <ListItem supportingText="Saturday · 4:00 PM">Dress rehearsal</ListItem>
      </List>
    </View>
  ),
};

/** Labs only: `preset` opts into the night slab with a tone row bar, one per preset. ATELIER routes leave it out. */
export const Presets: Story = {
  render: () => (
    <View className="gap-6 p-4 md:flex-row md:flex-wrap">
      {PRESETS.map((d) => (
        <View key={d} className="md:w-80">
          <List preset={d}>
            <ListItem supportingText="Selected" selected onPress={() => {}}>{PRESET_NAME[d]}</ListItem>
            <ListItem supportingText="Hover me" onPress={() => {}}>Next stop</ListItem>
          </List>
        </View>
      ))}
    </View>
  ),
};

/** G14: nav items are links; the current section carries aria-current="page". */
export const Navigation: Story = {
  render: () => (
    <View className="w-64 p-4">
      <List>
        <ListItem href="/admin/overview">Overview</ListItem>
        <ListItem href="/admin/members" current>Members</ListItem>
        <ListItem href="/admin/consent">Consent queue</ListItem>
        <ListItem href="/admin/audit">Audit log</ListItem>
      </List>
    </View>
  ),
};

/** States: populated with a selected row, and the plain rows above. A list has no empty, loading or error state of its own; the screen shows EmptyState, LoadingSkeleton or a Banner in its place. */
export const States: Story = {
  render: () => (
    <View className="max-w-content-form gap-6 p-4">
      <List>
        <ListItem leading={<Avatar name="Maya Rodriguez" size="sm" />} supportingText="Owner" onPress={() => {}}>Maya Rodriguez</ListItem>
        <ListItem leading={<Avatar name="Daniel Okafor" size="sm" />} supportingText="Admin" selected onPress={() => {}}>Daniel Okafor</ListItem>
        <ListItem leading={<Avatar name="Priya Raman" size="sm" />} supportingText="Invited">Priya Raman</ListItem>
      </List>
    </View>
  ),
};
