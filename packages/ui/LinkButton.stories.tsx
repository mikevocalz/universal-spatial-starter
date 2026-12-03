import type { Meta, StoryObj } from '@storybook/react-vite';
import { LinkButton } from './LinkButton';
import { Button } from './Button';
import { Text } from './Text';
import { View } from './tw';
import { check } from './story-assert';

const SIZES = ['sm', 'md', 'lg'] as const;

const meta = {
  title: 'UI/LinkButton',
  component: LinkButton,
  args: { title: 'Join the waitlist', href: '#waitlist' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['solid', 'outline', 'ghost', 'link'] },
    size: { control: 'inline-radio', options: SIZES },
  },
  render: (args) => (
    <View className="gap-4 bg-bg p-6">
      <LinkButton {...args} />
    </View>
  ),
} satisfies Meta<typeof LinkButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The page's one CTA as a link: Button's solid face, an `<a href>` underneath. */
export const Solid: Story = {
  play: ({ canvasElement }) => {
    const anchor = canvasElement.querySelector('a');
    check(anchor?.getAttribute('href') === '#waitlist', 'LinkButton must render an <a href>');
    check(anchor.textContent === 'Join the waitlist', `label: ${anchor?.textContent}`);
    check(!canvasElement.querySelector('a button'), 'a <button> is nested in the link');
  },
};

export const Outline: Story = { args: { variant: 'outline', title: 'Browse the collection' } };
export const Ghost: Story = { args: { variant: 'ghost', title: 'Care guide' } };

/** The text link: ink with an underline, never accent. */
export const TextLink: Story = {
  args: { variant: 'link', title: 'View bag' },
  play: ({ canvasElement }) => {
    const label = canvasElement.querySelector('a *:last-child') ?? canvasElement.querySelector('a');
    check(label, 'no link rendered');
    const style = getComputedStyle(label);
    check(style.textDecorationLine.includes('underline'), `link is not underlined: ${style.textDecorationLine}`);
  },
};

/** Each look at each size, beside a Button of the same size: one height per size. */
export const LooksBySize: Story = {
  render: () => (
    <View className="gap-4 bg-bg p-6">
      {SIZES.map((size) => (
        <View key={size} className="flex-row flex-wrap items-center gap-3">
          <Text className="w-8 text-sm text-text-muted">{size}</Text>
          <LinkButton size={size} title="Shop sofas" href="#shop" />
          <LinkButton size={size} variant="outline" title="Showroom" href="#showroom" />
          <LinkButton size={size} variant="ghost" title="Care" href="#care" />
          <Button size={size} variant="outline" title="Button" onPress={() => {}} />
          <LinkButton size={size} variant="link" title="View bag" href="#bag" />
        </View>
      ))}
    </View>
  ),
  play: ({ canvasElement }) => {
    const rows = Array.from(canvasElement.querySelectorAll<HTMLElement>(':scope > * > *'));
    for (const row of rows) {
      const controls = Array.from(row.querySelectorAll<HTMLElement>('a, button, [role="button"]')).slice(0, 4);
      const heights = new Set(controls.map((c) => Math.round(c.getBoundingClientRect().height)));
      check(heights.size <= 1, `mixed heights in a size row: ${[...heights].join(', ')}`);
    }
  },
};

/** Keyboard focus: Button's `focus` ring on the anchor. */
export const Focus: Story = {
  play: ({ canvasElement }) => {
    const anchor = canvasElement.querySelector<HTMLElement>('a');
    check(anchor, 'no link rendered');
    anchor.focus();
    check(document.activeElement === anchor, 'the link did not take focus');
  },
};

/** Labs only: the solid neon corner-cut face, opt-in through `cut`. */
export const LabsCut: Story = {
  name: 'Labs (neon) cut',
  render: () => (
    <View className="flex-row flex-wrap gap-4 bg-ink-950 p-6">
      <LinkButton cut title="Join the waitlist" href="#waitlist" />
      <LinkButton cut preset="cobalt" title="Cobalt" href="#cobalt" />
    </View>
  ),
};
