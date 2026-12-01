/**
 * The Viro model viewer's cloth (packages/spatial/viro-cloth.ts): a new set of
 * tiles registers one blend material per slot holding the old tile and the new,
 * names it on the model through `materialOverrides`, reports the signature, and
 * writes the screen's mix() to `cloth_mix` until it reads 1. Viro is mocked: this
 * checks what the hook asks of it, not what the GPU draws.
 */
import { render } from '@testing-library/react-native';
import { useEffect } from 'react';
import { useInstanceStore } from '@acme/ui';
// jest.mock below is hoisted above these imports, so viro-cloth gets the mocked Viro.
import { clothSignature, useClothOverrides, type ViroCloth } from '../../../spatial/viro-cloth';

const mockCreate = jest.fn();
const mockDelete = jest.fn();
const mockUniform = jest.fn();
jest.mock('../../../spatial/viro', () => ({
  ViroMaterials: {
    createMaterials: (defs: unknown) => mockCreate(defs),
    deleteMaterials: (names: unknown) => mockDelete(names),
    updateShaderUniform: (...args: unknown[]) => mockUniform(...args),
  },
}));

type Definition = { materialUniforms: { name: string; value: unknown }[] };

function Probe({ cloth, onOverrides }: { cloth: ViroCloth; onOverrides: (o: Record<string, string> | undefined) => void }) {
  const store = useInstanceStore<{ cloth: ViroCloth | null }>(() => ({ cloth }));
  useEffect(() => {
    store.setState({ cloth });
  }, [store, cloth]);
  const overrides = useClothOverrides(store);
  useEffect(() => {
    onOverrides(overrides);
  }, [overrides, onOverrides]);
  return null;
}

beforeEach(() => {
  mockCreate.mockClear();
  mockDelete.mockClear();
  mockUniform.mockClear();
  jest.spyOn(global, 'requestAnimationFrame').mockImplementation(() => 0);
});

afterEach(() => jest.restoreAllMocks());

const linen = 'https://cdn.test/linen.jpg';
const boucle = 'https://cdn.test/boucle.jpg';

describe('useClothOverrides', () => {
  it('names a blend material on the slot, fades from the old tile, and releases the old material', async () => {
    let overrides: Record<string, string> | undefined;
    const onOverrides = (o: Record<string, string> | undefined) => (overrides = o);
    const onCloth = jest.fn();
    let mix = 0;
    const cloth = (url: string, clothKey: string): ViroCloth => ({ slots: [{ slot: 'Upholstery', url }, { slot: 'Oak', url: null }], mix: () => mix, clothKey, onCloth });

    const view = await render(<Probe cloth={cloth(linen, '')} onOverrides={onOverrides} />);
    const first = Object.keys(mockCreate.mock.calls[0][0])[0];
    expect(overrides).toEqual({ Upholstery: first });
    expect(onCloth).toHaveBeenLastCalledWith(clothSignature([{ slot: 'Upholstery', url: linen }, { slot: 'Oak', url: null }]));

    mockCreate.mockClear();
    await view.rerender(<Probe cloth={cloth(boucle, onCloth.mock.calls[0][0])} onOverrides={onOverrides} />);
    const defs = mockCreate.mock.calls[0][0] as Record<string, Definition>;
    const second = Object.keys(defs)[0] ?? '';
    const uniforms = Object.fromEntries((defs[second]?.materialUniforms ?? []).map((u) => [u.name, u.value]));
    expect(uniforms).toEqual({ cloth_from: { uri: linen }, cloth_to: { uri: boucle }, cloth_mix: 0 });
    expect(overrides).toEqual({ Upholstery: second });
    expect(mockDelete).toHaveBeenCalledWith([first]);

    // The screen's fade for this signature: mix() goes to the material each frame, ending at 1.
    const signature = onCloth.mock.calls.at(-1)[0];
    mix = 0.5;
    await view.rerender(<Probe cloth={cloth(boucle, signature)} onOverrides={onOverrides} />);
    expect(mockUniform).toHaveBeenLastCalledWith(second, 'cloth_mix', 'float', 0.5);
  });

  it('leaves a slot whose tile is null to the model', async () => {
    let overrides: Record<string, string> | undefined;
    await render(<Probe cloth={{ slots: [{ slot: 'Upholstery', url: null }], mix: () => 1, clothKey: '', onCloth: jest.fn() }} onOverrides={(o) => (overrides = o)} />);
    expect(mockCreate).not.toHaveBeenCalled();
    expect(overrides).toEqual({});
  });
});
