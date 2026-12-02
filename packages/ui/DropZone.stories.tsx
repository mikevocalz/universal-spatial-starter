import type { Meta, StoryObj } from '@storybook/react-vite';
import { DropZone, type DropAsset } from './DropZone';
import { View } from './tw';
import { FileUp, Paperclip } from './icons';
import { Text } from './Text';
import { Image } from './Image';
import { create } from 'zustand';
import { CONTROL_TONES } from './preset/tones';
import { PRESETS, PRESET_NAME } from './preset/presets';

// Story state — zustand always (repo rule).
const useDropStory = create<{
  active: boolean; dropped: DropAsset[];
  setActive: (active: boolean) => void; addAssets: (assets: DropAsset[]) => void;
}>((set) => ({
  active: false, dropped: [],
  setActive: (active) => set({ active }),
  addAssets: (assets) => set((s) => ({ active: false, dropped: [...s.dropped, ...assets] })),
}));

const meta = {
  title: 'UI/DropZone',
  component: DropZone,
  argTypes: {
    preset: { control: 'inline-radio', options: [undefined, ...PRESETS] },
    tone: { control: 'select', options: [undefined, ...CONTROL_TONES] },
    active: { control: 'boolean' },
  },
} satisfies Meta<typeof DropZone>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Basic: Story = {
  render: function Render() {
    const { active, setActive, dropped, addAssets } = useDropStory();
    return (
      <View className="max-w-content-detail gap-4 p-6">
        <DropZone
          active={active}
          onEnter={() => setActive(true)}
          onExit={() => setActive(false)}
          onDrop={({ assets }) => addAssets(assets)}
        />
        {dropped.length ? (
          <View className="flex-row flex-wrap gap-3">
            {dropped.map((a, i) =>
              a.uri && a.type.startsWith('image') ? (
                <Image
                  key={i}
                  src={a.uri}
                  alt={a.fileName ?? 'Dropped image'}
                  unoptimized
                  className="h-24 w-24 border border-border/60 shadow-card"
                />
              ) : (
                <View key={i} className="flex-row items-center gap-2 rounded-control border border-border bg-surface-raised px-3 py-1.5 shadow-card">
                  <Paperclip size={14} aria-hidden className="text-text-muted" />
                  <Text variant="caption">{a.fileName ?? a.text ?? a.type}</Text>
                </View>
              ),
            )}
          </View>
        ) : null}
      </View>
    );
  },
};

export const CustomContent: Story = {
  render: () => (
    <View className="max-w-content-form p-6">
      <DropZone title="Add attachments" description="Up to 10 files. Images, PDFs, and text." glyph={<FileUp size={28} aria-hidden />} />
    </View>
  ),
};

/** Labs only: `preset` opts into the night well with a tone border, resting and drag-over (tone glow). ATELIER routes leave it out. */
export const Presets: Story = {
  render: () => (
    <View className="gap-4 p-6 md:flex-row md:flex-wrap">
      {PRESETS.map((d, i) => (
        <DropZone
          key={d}
          preset={d}
          active={i % 2 === 1}
          title={i % 2 === 1 ? 'Release to attach' : `Drop a ${PRESET_NAME[d]} photo`}
          description="Images, documents and audio."
          className="md:w-80"
        />
      ))}
    </View>
  ),
};

/** States: resting and drag over (active). A drop zone has no loading, empty or error state of its own; the upload list beside it owns those. */
export const States: Story = {
  render: () => (
    <View className="max-w-content-detail gap-4 p-6 md:flex-row">
      <DropZone title="Drop room photos" description="JPEG or PNG, up to 20 MB each." className="md:flex-1" />
      <DropZone active title="Release to attach" description="JPEG or PNG, up to 20 MB each." className="md:flex-1" />
    </View>
  ),
};
