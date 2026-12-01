import type { Meta, StoryObj } from '@storybook/react-vite';
import { swatchImage, type StarterSwatch } from '@acme/assets/images';
import { atelier, semantic } from '@acme/theme';
import { useInstanceStore, useStore } from '@acme/ui';
import { useMaterialSwap } from '@acme/ui/motion-recipes';
import { Pressable, Text, View } from '@acme/ui/tw';
import { ConfiguratorCanvas } from './ConfiguratorCanvas.web';
import type { ConfiguratorParams, ConfiguratorStatus } from './configurator-scene';

/**
 * The configurator's cloth crossfade on its own. The model is a generated
 * glTF panel (geometry only, built below) with one material slot named
 * `Upholstery`; the cloth is the starter pack's swatch tiles. Choosing another
 * cloth fades it in over the old one on the material-blend beat
 * (`useMaterialSwap().mix()` into the scene's blend uniform); under reduced
 * motion the new cloth is drawn at once.
 */
const meta = { title: 'Configurator/Cloth crossfade', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** A 2 m × 1.2 m panel facing +Z, with UVs, as a self-contained glTF (data URI buffer). */
function panelModel(): string {
  const positions = [-1, -0.6, 0, 1, -0.6, 0, 1, 0.6, 0, -1, 0.6, 0];
  const normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
  const uvs = [0, 1, 1, 1, 1, 0, 0, 0];
  const indices = [0, 1, 2, 0, 2, 3];
  const bytes = new Uint8Array(48 + 48 + 32 + 12);
  const view = new DataView(bytes.buffer);
  positions.forEach((v, i) => view.setFloat32(i * 4, v, true));
  normals.forEach((v, i) => view.setFloat32(48 + i * 4, v, true));
  uvs.forEach((v, i) => view.setFloat32(96 + i * 4, v, true));
  indices.forEach((v, i) => view.setUint16(128 + i * 2, v, true));
  const base64 = btoa(String.fromCharCode(...bytes));
  const gltf = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ name: 'Upholstery', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 } }],
    buffers: [{ byteLength: bytes.length, uri: `data:application/octet-stream;base64,${base64}` }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 48 },
      { buffer: 0, byteOffset: 48, byteLength: 48 },
      { buffer: 0, byteOffset: 96, byteLength: 32 },
      { buffer: 0, byteOffset: 128, byteLength: 12 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3', min: [-1, -0.6, 0], max: [1, 0.6, 0] },
      { bufferView: 1, componentType: 5126, count: 4, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: 4, type: 'VEC2' },
      { bufferView: 3, componentType: 5123, count: 6, type: 'SCALAR' },
    ],
  };
  return `data:model/gltf+json;base64,${btoa(JSON.stringify(gltf))}`;
}

const MODEL = panelModel();
const CLOTHS: readonly { id: StarterSwatch; name: string }[] = [
  { id: 'ivory-boucle', name: 'Ivory bouclé' },
  { id: 'charcoal-felt', name: 'Charcoal felt' },
];
const tile = (id: StarterSwatch) => {
  const src = swatchImage(id).src;
  if (typeof src === 'number') throw new Error('a Metro asset id reached the web story');
  // Vite imports an image as its URL string; Next as { src, width, height }.
  return typeof src === 'string' ? (src as string) : src.src;
};

function ClothDemo() {
  const store = useInstanceStore(() => ({ cloth: CLOTHS[0]!.id as StarterSwatch, status: 'loading' as ConfiguratorStatus, shown: '' }));
  const cloth = useStore(store, (s) => s.cloth);
  const status = useStore(store, (s) => s.status);
  const shown = useStore(store, (s) => s.shown);
  const slots = [{ slot: 'Upholstery', url: tile(cloth) }];
  const swap = useMaterialSwap(shown);
  const params: ConfiguratorParams = {
    modelUrl: MODEL,
    scale: 1,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    slots,
    background: semantic['surface-sunken'].light,
    sky: atelier.linen,
    ground: atelier.well,
    lighting: null,
    blend: swap.mix,
    clothKey: shown,
    onCloth: (next) => store.setState({ shown: next }),
    onStatus: (next) => store.setState({ status: next }),
  };
  return (
    <View className="gap-4 bg-bg p-6">
      <View className="h-96 w-full max-w-2xl" testID="cloth-stage">
        <ConfiguratorCanvas params={params} label="Cloth on the model" onBackendChange={() => undefined} />
      </View>
      <View role="radiogroup" aria-label="Cloth" className="flex-row gap-2">
        {CLOTHS.map(({ id, name }) => (
          <Pressable key={id} role="radio" aria-checked={cloth === id} aria-label={name} onPress={() => store.setState({ cloth: id })} className="min-h-11 justify-center border-2 border-border px-4">
            <Text>{name}</Text>
          </Pressable>
        ))}
      </View>
      <Text testID="cloth-status">{status}</Text>
    </View>
  );
}

export const ClothCrossfade: Story = { render: () => <ClothDemo /> };
