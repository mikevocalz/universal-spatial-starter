import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextField, type PasteEventPayload } from './TextField';
import { View } from './tw';
import { check } from './story-assert';
import { Text } from './Text';
import { Image } from './Image';
import { create } from 'zustand';

// Story state — zustand always (repo rule).
const usePasteStory = create<{
  value: string; images: string[];
  setValue: (value: string) => void; addImages: (uris: string[]) => void;
}>((set) => ({
  value: '', images: [],
  setValue: (value) => set({ value }),
  addImages: (uris) => set((s) => ({ images: [...s.images, ...uris] })),
}));

const meta = {
  title: 'UI/TextField',
  component: TextField,
  args: { label: 'Field' },
  argTypes: {
    disabled: { control: 'boolean' },
    error: { control: 'text' },
  },
} satisfies Meta<typeof TextField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const States: Story = {
  render: () => (
    <View className="max-w-content-form gap-4 bg-bg p-4">
      <TextField label="Full name" placeholder="Your name" />
      <TextField label="Email" placeholder="you@example.com" hint="We never share your email." />
      <TextField label="Phone" placeholder="(555) 555-5555" error="Enter a valid phone number." />
      <TextField label="Locked" placeholder="Read only" disabled />
    </View>
  ),
};

export const WithPaste: Story = {
  render: function Render() {
    const { value, setValue, images, addImages } = usePasteStory();
    const onPaste = (payload: PasteEventPayload) => {
      // Text pastes insert into the field natively (value arrives via onChangeText).
      if (payload.type === 'images') addImages(payload.uris);
    };
    return (
      <View className="max-w-content-form gap-4 bg-bg p-4">
        <TextField
          label="Message"
          placeholder="Paste text or an image…"
          hint="Copy an image to the clipboard, then paste it into the field."
          value={value}
          onChangeText={setValue}
          onPaste={onPaste}
        />
        {images.length ? (
          <View className="flex-row flex-wrap gap-3">
            {images.map((uri, i) => (
              <Image
                key={i}
                src={uri}
                alt="Pasted"
                unoptimized
                className="h-20 w-20 rounded-lg border border-border"
              />
            ))}
          </View>
        ) : (
          <Text variant="caption" tone="muted">Pasted images appear here.</Text>
        )}
      </View>
    );
  },
};

/** Labs only: the neon night well with a tone nameplate, opt-in through `surface="well"`. */
export const LabsWell: Story = {
  name: 'Labs (neon) well',
  parameters: { a11y: { test: 'error' } },
  render: () => (
    <View className="scheme-dark max-w-content-form gap-5 bg-ink-950 p-4">
      <TextField surface="well" preset="cobalt" label="Room name" placeholder="North living room" />
      <TextField surface="well" preset="amber" label="Delivery address" placeholder="40 Linden Row" />
      <TextField surface="well" preset="clay" label="Floor" placeholder="Second floor" hint="White-glove delivery carries it up." />
      <TextField surface="well" preset="azure" label="Sky bridge" error="Pick a bridge that exists." defaultValue="Level 90" />
      <TextField surface="well" rounded={false} label="Square well" defaultValue="Read only" disabled />
    </View>
  ),
};

/**
 * The kit field on a filled value: a raised face, a `border-strong` edge, the
 * control radius and the label above in type-label `text`. Hint, error and
 * disabled.
 */
export const Filled: Story = {
  render: () => (
    <View className="max-w-content-form gap-5 bg-bg p-4">
      <TextField label="Email" placeholder="you@example.com" hint="We send a code to this address." defaultValue="ada@example.com" />
      <TextField label="Birth year" defaultValue="20" error="Enter all four digits of the year." />
      <TextField label="Locked" disabled defaultValue="Read only" />
    </View>
  ),
};

const useClearStory = create<{ value: string; setValue: (value: string) => void }>((set) => ({
  value: 'Bodega Cee',
  setValue: (value) => set({ value }),
}));

/** `clearable`: a 44 pt clear control inside the field while it has text. */
export const Clearable: Story = {
  render: function Render() {
    const { value, setValue } = useClearStory();
    return (
      <View className="max-w-content-form gap-5 bg-bg p-4">
        <TextField
          label="Display name"
          hint="Up to 16 characters."
          value={value}
          onChangeText={setValue}
          clearable
        />
        <TextField surface="well" label="Room name (labs well)" value={value} onChangeText={setValue} clearable />
      </View>
    );
  },
};

/** Keyboard focus: the edge turns to the `focus` role. */
export const Focus: Story = {
  args: { hint: 'Visible to your team.', label: 'Email', placeholder: 'you@example.com' },
  render: (args) => (
    <View className="max-w-content-form bg-bg p-4">
      <TextField {...args} />
    </View>
  ),
  play: ({ canvasElement }) => {
    const input = canvasElement.querySelector<HTMLInputElement>('input');
    check(input, 'no input rendered');
    const label = canvasElement.querySelector('label');
    check(label?.control === input, 'the visible label must activate the field');
    label.click();
    const description = input.getAttribute('aria-describedby');
    check(description && document.getElementById(description)?.textContent === 'Visible to your team.', 'the field must expose its hint');
    check(document.activeElement === input, 'the field did not take focus');
    check(getComputedStyle(input).borderTopLeftRadius === '8px', 'the field is not on the control radius');
  },
};
