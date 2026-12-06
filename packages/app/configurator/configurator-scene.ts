// The configurator's three.js scene: the product's approved GLB, retextured
// per material slot, orbited by pointer drag. It runs on WebGPURenderer
// (packages/ui/three/ThreeCanvas), WebGPU first and WebGL2 on web without it.
//
// GLTFLoader: three@0.187.0 package.json maps "./addons/*" to
// "./examples/jsm/*", so this is examples/jsm/loaders/GLTFLoader.js. It
// imports from 'three', whose core (build/three.core.js) is the same module
// three/webgpu re-exports, so the meshes it builds belong to the renderer's
// class graph and WebGPURenderer converts their standard materials to node
// materials.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ThreeFrame, ThreeSetup } from '@acme/ui/three';
import type * as ThreeWebGpu from 'three/webgpu';
import type { LightRig } from '../lighting/model';

import type { BaseColor } from './authored-finish';

export type ConfiguratorStatus = 'loading' | 'ready' | 'failed';

/** One model material to retexture, and the tile to use; `url: null` puts the model's own texture back. */
export interface SlotTexture {
  readonly slot: string;
  readonly url: string | null;
  readonly tint?: BaseColor | undefined;
}

export interface ConfiguratorParams {
  readonly modelUrl: string;
  readonly morph?: string | undefined;
  readonly scale: number;
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
  readonly slots: readonly SlotTexture[];
  /** Scene fill, a theme colour (surface-sunken for the current scheme). */
  readonly background: string;
  readonly sky: string;
  readonly ground: string;
  /** Studio+ lighting simulation; null is the studio light every customer sees. */
  readonly lighting: LightRig | null;
  readonly onStatus: (status: ConfiguratorStatus) => void;
}

/** Swatch tiles are 1024 px seamless squares; repeat a few across a sofa-sized surface. */
const TILE_REPEAT = 3;
const PITCH_MIN = -0.05;
/** The default studio light: hemisphere fill and one key, in three's physical units. */
const STUDIO_FILL = 1.4;
const STUDIO_KEY = 2.2;
/** Lit by the simulation, the sun at full strength is a little brighter than the studio key. */
const SUN_KEY = 2.8;
const LAMP_FILL = 1.6;
const PITCH_MAX = 0.9;

type Material = ThreeWebGpu.Material & { map?: ThreeWebGpu.Texture | null; color?: ThreeWebGpu.Color; name: string };

/**
 * Decodes a tile into an ImageBitmap. In a browser `createImageBitmap` takes
 * a Blob; react-native-webgpu installs a global that takes the encoded bytes
 * (react-native-webgpu/src/main/index.tsx: `global.createImageBitmap`,
 * typed in src/index.tsx as accepting ArrayBuffer).
 */
async function decodeTile(url: string): Promise<ImageBitmap> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`swatch ${response.status}`);
  const bytes = await response.arrayBuffer();
  const browser = typeof document !== 'undefined';
  return browser ? createImageBitmap(new Blob([bytes])) : (createImageBitmap as unknown as (b: ArrayBuffer) => Promise<ImageBitmap>)(bytes);
}

export const setup: ThreeSetup<ConfiguratorParams> = ({ THREE, invalidate }, initial) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(initial.background);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 100);

  const fill = new THREE.HemisphereLight(initial.sky, initial.ground, STUDIO_FILL);
  const key = new THREE.DirectionalLight(initial.sky, STUDIO_KEY);
  key.position.set(-2.5, 4, 3);
  // The key aims at the model's centre once it loads (`target` below).
  scene.add(fill, key, key.target);

  const pivot = new THREE.Group();
  scene.add(pivot);

  let latest = initial;
  let disposed = false;
  let radius = 1;
  const target = new THREE.Vector3();
  let yaw = 0.6;
  let pitch = 0.25;
  let drag: { x: number; y: number } | null = null;

  /** Materials by name, and each one's own texture so a slot can go back to it. */
  const slots = new Map<string, Material[]>();
  const ownMaps = new Map<Material, ThreeWebGpu.Texture | null>();
  const ownColors = new Map<Material, ThreeWebGpu.Color>();
  const tiles = new Map<string, Promise<ThreeWebGpu.Texture>>();
  const finishMeshes: { weights: number[]; index: number; target: string }[] = [];
  const applyFinish = (selected: string | undefined) => {
    for (const { weights, index, target } of finishMeshes) weights[index] = selected === target ? 1 : 0;
  };
  let applied = '';

  // What was last applied; the screen memoizes the rig, so identity says whether it changed.
  let lit: { rig: LightRig | null; sky: string; ground: string } | null = null;
  /** Applies the rig, or puts the studio light back. Runs only when the rig or the theme changes. */
  const light = (params: ConfiguratorParams) => {
    const rig = params.lighting;
    if (lit && lit.rig === rig && lit.sky === params.sky && lit.ground === params.ground) return;
    lit = { rig, sky: params.sky, ground: params.ground };
    if (!rig) {
      fill.color.set(params.sky);
      fill.groundColor.set(params.ground);
      fill.intensity = STUDIO_FILL;
      key.color.set(params.sky);
      key.intensity = STUDIO_KEY;
      key.position.set(target.x - 2.5, target.y + 4, target.z + 3);
    } else {
      fill.color.setRGB(...rig.fill.sky, THREE.SRGBColorSpace);
      fill.groundColor.setRGB(...rig.fill.ground, THREE.SRGBColorSpace);
      fill.intensity = LAMP_FILL * rig.fill.strength;
      key.color.setRGB(...rig.sun.color, THREE.SRGBColorSpace);
      key.intensity = SUN_KEY * rig.sun.strength;
      // The light sits back along its direction, aimed at the model.
      const [dx, dy, dz] = rig.sun.direction;
      const reach = Math.max(radius, 0.5) * 6;
      key.position.set(target.x - dx * reach, target.y - dy * reach, target.z - dz * reach);
    }
    key.target.position.copy(target);
    invalidate();
  };

  const place = () => {
    const distance = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.15;
    const flat = Math.cos(pitch) * distance;
    camera.position.set(target.x + Math.sin(yaw) * flat, target.y + Math.sin(pitch) * distance, target.z + Math.cos(yaw) * flat);
    camera.lookAt(target);
  };
  place();

  const tile = (url: string) => {
    let pending = tiles.get(url);
    if (!pending) {
      pending = decodeTile(url).then((bitmap) => {
        const texture = new THREE.Texture(bitmap);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(TILE_REPEAT, TILE_REPEAT);
        // glTF UVs put the origin top-left (as GLTFLoader's own textures, flipY false).
        texture.flipY = false;
        texture.needsUpdate = true;
        return texture;
      });
      tiles.set(url, pending);
    }
    return pending;
  };

  const retexture = (wanted: readonly SlotTexture[]) => {
    const signature = wanted.map((s) => `${s.slot}=${s.tint?.join(',') ?? s.url ?? ''}`).join('|');
    if (signature === applied || slots.size === 0) return;
    applied = signature;
    for (const { slot, url, tint } of wanted) {
      const materials = slots.get(slot) ?? [];
      for (const material of materials) {
        const original = ownColors.get(material);
        if (tint) material.color?.setRGB(...tint);
        else if (original) material.color?.copy(original);
      }
      if (tint || url === null) {
        for (const material of materials) {
          material.map = ownMaps.get(material) ?? null;
          material.needsUpdate = true;
        }
        continue;
      }
      void tile(url)
        .then((texture) => {
          if (disposed || applied !== signature) return;
          for (const material of materials) {
            material.map = texture;
            material.needsUpdate = true;
          }
          invalidate();
        })
        .catch((error: unknown) => {
          // The model keeps its own texture for this slot; the chip still records the choice.
          console.warn(`[configurator] swatch for ${slot} did not load.`, error);
          tiles.delete(url);
        });
    }
    invalidate();
  };

  new GLTFLoader()
    .loadAsync(initial.modelUrl)
    .then((gltf) => {
      if (disposed) return;
      const model = gltf.scene as unknown as ThreeWebGpu.Object3D;
      const s = initial.scale;
      model.scale.set(s, s, s);
      model.position.set(...initial.position);
      model.rotation.set(...initial.rotation.map((d) => THREE.MathUtils.degToRad(d)) as [number, number, number]);
      model.traverse((node) => {
        const mesh = node as ThreeWebGpu.Mesh;
        if (!mesh.isMesh) return;
        if (mesh.morphTargetInfluences) {
          for (const [target, index] of Object.entries(mesh.morphTargetDictionary ?? {})) {
            if (target.startsWith('finish_')) finishMeshes.push({ weights: mesh.morphTargetInfluences, index, target });
          }
        }
        for (const material of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Material[]) {
          if (!material.name) continue;
          if (material.color && !ownColors.has(material)) ownColors.set(material, material.color.clone());
          if (!ownMaps.has(material)) ownMaps.set(material, material.map ?? null);
          const list = slots.get(material.name) ?? [];
          if (!list.includes(material)) list.push(material);
          slots.set(material.name, list);
        }
      });
      applyFinish(latest.morph);
      pivot.add(model);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      box.getCenter(target);
      radius = Math.max(size.length() / 2, 0.1);
      place();
      lit = null;
      light(latest);
      retexture(latest.slots);
      latest.onStatus('ready');
      invalidate();
    })
    .catch((error: unknown) => {
      if (disposed) return;
      console.error('[configurator] model did not load.', error);
      latest.onStatus('failed');
    });

  return {
    scene,
    camera,
    resize: (width, height) => {
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
    },
    update: (frame: ThreeFrame, params) => {
      if (latest.morph !== params.morph) { applyFinish(params.morph); invalidate(); }
      latest = params;
      const { pointer } = frame;
      if (pointer.pressed && pointer.inside) {
        if (drag) {
          yaw -= (pointer.x - drag.x) * Math.PI;
          pitch = THREE.MathUtils.clamp(pitch - (pointer.y - drag.y) * 1.2, PITCH_MIN, PITCH_MAX);
          place();
        }
        drag = { x: pointer.x, y: pointer.y };
      } else {
        drag = null;
      }
      (scene.background as ThreeWebGpu.Color).set(params.background);
      light(params);
      retexture(params.slots);
    },
    dispose: () => {
      disposed = true;
      for (const pending of tiles.values()) void pending.then((texture) => texture.dispose()).catch(() => undefined);
      pivot.traverse((node) => {
        const mesh = node as ThreeWebGpu.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose();
      });
    },
  };
};
