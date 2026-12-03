import type { Meta, StoryObj } from '@storybook/react-vite';
import { productImage } from '@acme/assets/images';
import { SceneFrame } from './layout/SceneFrame';
import { Photo } from './Photo';
import { Text } from './Text';
import { View } from './tw';

const meta = { title: 'Layout/SceneFrame', component: SceneFrame } satisfies Meta<typeof SceneFrame>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The stage frame around a 3D view, shown here with what it holds before and
 * instead of a renderer: the loading fill with its message, a still in place
 * of the scene, the unavailable message, and the night orbit stage. Story
 * captures never start a WebGPU or Viro renderer.
 */
export const States: Story = {
  render: () => (
    <View className="gap-6 p-4 md:flex-row md:flex-wrap">
      <View className="gap-2 md:w-80">
        <SceneFrame aria-busy>
          <View className="absolute inset-0 items-center justify-center">
            <Text tone="muted">Loading the model</Text>
          </View>
        </SceneFrame>
        <Text tone="muted">Loading</Text>
      </View>
      <View className="gap-2 md:w-80">
        <SceneFrame role="img" aria-label="Arc sofa">
          <Photo image={productImage('arc-sofa', 'packshot')} alt="" rounded={false} className="absolute inset-0" sizes="320px" />
        </SceneFrame>
        <Text tone="muted">Populated (a still in the frame)</Text>
      </View>
      <View className="gap-2 md:w-80">
        <SceneFrame aspect="square" className="items-center justify-center p-6">
          <Text tone="muted" className="text-center">3D viewing is not available on this device.</Text>
        </SceneFrame>
        <Text tone="muted">Unavailable</Text>
      </View>
      <View className="gap-2 md:w-80">
        <SceneFrame aspect="square" surface="night" role="region" aria-label="Orbit stage" />
        <Text tone="muted">Night stage</Text>
      </View>
    </View>
  ),
};
