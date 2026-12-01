'use client';

import { useEffect } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import { useInstanceStore, useStore } from '@acme/ui';
import { ViroMaterials } from './viro';

/** One model material to dress, and the tile to dress it in; `url: null` leaves the model's own. */
export interface ViroClothSlot {
  readonly slot: string;
  readonly url: string | null;
}

/**
 * The cloth a screen wants on the model, and the fade that brings it in. It is
 * the native counterpart of the three.js configurator's `slots`, `blend`,
 * `clothKey` and `onCloth` (packages/app/configurator/configurator-scene.ts).
 */
export interface ViroCloth {
  readonly slots: readonly ViroClothSlot[];
  /** `useMaterialSwap().mix()`: 0 draws the old cloth, 1 the new. Read every frame while a fade runs. */
  readonly mix: () => number;
  /** The signature the screen's `useMaterialSwap` is keyed by (the last one `onCloth` reported). */
  readonly clothKey: string;
  /** The model now names the materials for this signature; the screen starts the fade. */
  readonly onCloth: (signature: string) => void;
}

/** Cloth reaches the scene through a store, as lighting does: a navigator reads its scene once. */
export type ClothStore = StoreApi<{ cloth: ViroCloth | null }>;

/** Same signature the three.js scene reports, so either renderer keys the same swap. */
export function clothSignature(slots: readonly ViroClothSlot[]): string {
  return slots.map((s) => `${s.slot}=${s.url ?? ''}`).join('|');
}

/** Swatch tiles are 1024 px seamless squares; the three.js scene repeats them 3 times too. */
const TILE_REPEAT = '3.0';
const MIX_UNIFORM = 'cloth_mix';

/**
 * A material merged into one glTF material (Viro3DObject `materialOverrides`).
 * Its surface modifier draws the model material's own colour times the two
 * tiles mixed by `cloth_mix`, which is the three.js colour node
 * `materialColor × mix(old, new, blend)`. `textureGrad` with the unwrapped
 * derivatives keeps the mip level steady across the `fract` seam. PBR is named
 * because an override always carries its lighting model, and Viro's default is
 * Blinn.
 */
function clothMaterial(from: string, to: string) {
  return {
    lightingModel: 'PBR' as const,
    shaderModifiers: {
      surface: {
        uniforms: ['uniform sampler2D cloth_from;', 'uniform sampler2D cloth_to;', `uniform highp float ${MIX_UNIFORM};`].join('\n'),
        body: [
          `highp vec2 cloth_uv = _surface.diffuse_texcoord * ${TILE_REPEAT};`,
          'highp vec2 cloth_dx = dFdx(cloth_uv);',
          'highp vec2 cloth_dy = dFdy(cloth_uv);',
          'highp vec4 cloth_old = textureGrad(cloth_from, fract(cloth_uv), cloth_dx, cloth_dy);',
          'highp vec4 cloth_new = textureGrad(cloth_to, fract(cloth_uv), cloth_dx, cloth_dy);',
          `_surface.diffuse_color = material_diffuse_surface_color * mix(cloth_old, cloth_new, ${MIX_UNIFORM});`,
        ].join('\n'),
      },
    },
    materialUniforms: [
      { name: 'cloth_from', type: 'sampler2D' as const, value: { uri: from } },
      { name: 'cloth_to', type: 'sampler2D' as const, value: { uri: to } },
      // Held on the old cloth until the screen starts the fade.
      { name: MIX_UNIFORM, type: 'float' as const, value: 0 },
    ],
  };
}

let serial = 0;

interface ClothState {
  /** glTF material name to the registered material merged into it. */
  overrides: Record<string, string>;
  /** The signature `overrides` draws. */
  applied: string;
  /** Each slot's tile as last drawn: the `from` of the next fade. */
  shown: Record<string, string | null>;
  /** Registered materials the model no longer names, released once it has moved on. */
  retired: string[];
  /** A signature to report through `onCloth` once the model names its materials. */
  pending: string | null;
}

/**
 * The `materialOverrides` that dress the model in `cloth`, and the per-frame
 * `cloth_mix` updates that fade it in. A new set of tiles registers one
 * material per slot holding the old tile and the new at mix 0; once the model
 * names them the signature goes out through `onCloth`, the screen's
 * `useMaterialSwap` restarts, and every frame until `mix()` reads 1 writes it
 * to the materials (ViroMaterials.updateShaderUniform reaches the merged
 * copies). A slot with nothing of ours on it before (the model's own texture)
 * cuts to the new tile: the model's own texture has no URL to sample.
 */
export function useClothOverrides(clothStore: ClothStore | undefined): Record<string, string> | undefined {
  const fallback = useInstanceStore<{ cloth: ViroCloth | null }>(() => ({ cloth: null }));
  const source = clothStore ?? fallback;
  const cloth = useStore(source, (s) => s.cloth);
  const state = useInstanceStore<ClothState>(() => ({ overrides: {}, applied: '', shown: {}, retired: [], pending: null }));
  const overrides = useStore(state, (s) => s.overrides);
  const signature = cloth ? clothSignature(cloth.slots) : '';
  const clothKey = cloth?.clothKey ?? null;

  // A new set of tiles: register the materials, then name them on the model.
  useEffect(() => {
    const wanted = source.getState().cloth;
    if (!wanted) return;
    const current = state.getState();
    if (signature === current.applied) return;
    const next: Record<string, string> = {};
    const shown: Record<string, string | null> = {};
    const definitions: Record<string, ReturnType<typeof clothMaterial>> = {};
    for (const { slot, url } of wanted.slots) {
      shown[slot] = url;
      if (url === null) continue;
      const name = `atelier.cloth.${++serial}`;
      definitions[name] = clothMaterial(current.shown[slot] ?? url, url);
      next[slot] = name;
    }
    if (Object.keys(definitions).length > 0) ViroMaterials.createMaterials(definitions);
    state.setState({
      overrides: next,
      applied: signature,
      shown,
      retired: [...current.retired, ...Object.values(current.overrides)],
      pending: signature,
    });
  }, [signature, source, state]);

  // The model names the new materials: release the old ones and start the fade.
  useEffect(() => {
    const { retired, pending } = state.getState();
    if (retired.length > 0) {
      ViroMaterials.deleteMaterials(retired);
      state.setState({ retired: [] });
    }
    if (pending !== null) {
      state.setState({ pending: null });
      source.getState().cloth?.onCloth(pending);
    }
  }, [overrides, source, state]);

  // The screen's fade for the cloth on the model: write mix() each frame until it reads 1.
  useEffect(() => {
    const { applied, overrides: named } = state.getState();
    const names = Object.values(named);
    if (clothKey === null || clothKey !== applied || names.length === 0) return;
    let frame = 0;
    const tick = () => {
      const mix = Math.min(1, Math.max(0, source.getState().cloth?.mix() ?? 1));
      for (const name of names) ViroMaterials.updateShaderUniform(name, MIX_UNIFORM, 'float', mix);
      if (mix < 1) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [clothKey, overrides, source, state]);

  // The scene goes: nothing names its materials any more.
  useEffect(
    () => () => {
      const { overrides: named, retired } = state.getState();
      const names = [...retired, ...Object.values(named)];
      if (names.length > 0) ViroMaterials.deleteMaterials(names);
    },
    [state],
  );

  return cloth ? overrides : undefined;
}
