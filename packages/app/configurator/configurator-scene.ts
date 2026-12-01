// The configurator's three.js scene: the product's approved GLB, retextured
// per material slot, orbited by pointer drag. A new cloth crossfades in over
// the old one on the model: each slot's material samples two textures and a
// TSL `mix` blends them by one uniform, which the screen drives from
// Kinetrell's `useMaterialSwap().mix()` (params.blend), the same beat as the
// photo crossfade on the product page. Under reduced motion `mix()` reads 1
// at once, so the new cloth is at rest in the one frame drawn. It runs on WebGPURenderer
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

export type ConfiguratorStatus = 'loading' | 'ready' | 'failed';

/** One model material to retexture, and the tile to use; `url: null` puts the model's own texture back. */
export interface SlotTexture {
  readonly slot: string;
  readonly url: string | null;
}

export interface ConfiguratorParams {
  readonly modelUrl: string;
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
  /**
   * The crossfade's progress, 0 to 1, read every frame: `useMaterialSwap().mix`
   * (motion-recipes, grammar `materialBlendMotion`). 1 shows the chosen cloth.
   */
  readonly blend: () => number;
  /** The cloth signature the screen's `useMaterialSwap` is keyed by (the last one `onCloth` reported). */
  readonly clothKey: string;
  /** The scene has put this cloth signature on the model and compiled it; start the fade. */
  readonly onCloth: (signature: string) => void;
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

type Material = ThreeWebGpu.Material & { map?: ThreeWebGpu.Texture | null; name: string };
type TextureNode = ReturnType<typeof ThreeWebGpu.TSL.texture>;
// @types/three 0.187 types a TextureNode apart from the vec4 node it samples as.
type Vec4Node = ReturnType<typeof ThreeWebGpu.TSL.vec4>;
const sample = (node: TextureNode) => node as unknown as Vec4Node;
/** A slot material's two cloth textures: `from` fades out as `to` fades in. */
interface ClothBlend {
  from: ThreeWebGpu.Texture;
  to: ThreeWebGpu.Texture;
}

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

export const setup: ThreeSetup<ConfiguratorParams> = ({ THREE, renderer, invalidate }, initial) => {
  const { TSL } = THREE;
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
  const blends = new Map<Material, ClothBlend>();
  /** The one blend uniform every slot shares: a pick changes its slots together. */
  const blend = TSL.uniform(1);
  /** Stands in for a slot with no texture of its own, so `mix` always has two samples. */
  const plain = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  plain.colorSpace = THREE.SRGBColorSpace;
  plain.needsUpdate = true;
  /** Shows `texture` on a slot material, crossfading from what it showed. */
  // The colour node is rebuilt for each pick rather than re-pointing a
  // texture node at a new texture: WebGPURenderer keeps a texture binding
  // once a material has drawn, so a new pair of texture nodes and
  // `needsUpdate` is what makes the new cloth reach the shader. It runs once
  // per pick, never per frame.
  const paint = (material: Material, cloth: ClothBlend) => {
    (material as unknown as ThreeWebGpu.NodeMaterial).colorNode = TSL.materialColor.mul(TSL.mix(sample(TSL.texture(cloth.from)), sample(TSL.texture(cloth.to)), blend));
    material.needsUpdate = true;
  };
  const show = (material: Material, texture: ThreeWebGpu.Texture, fade: boolean) => {
    const cloth = blends.get(material);
    if (!cloth) return;
    cloth.from = fade ? cloth.to : texture;
    cloth.to = texture;
    paint(material, cloth);
  };
  const retired: ThreeWebGpu.Material[] = [];
  /** A pick put on the model whose fade has not started yet: the blend stays on the old cloth. */
  let held: string | null = null;
  /** A pick put on the model and not yet reported: reported after one drawn frame. */
  let reporting: string | null = null;
  let built = false;
  const tiles = new Map<string, Promise<ThreeWebGpu.Texture>>();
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

  /**
   * Loads every tile a pick needs, then puts them on the model in one step:
   * each slot's old cloth becomes `from`, the new one `to`, and the blend is
   * held at 0 (the old cloth) for the frame that builds the new material.
   * After that frame the scene reports the signature through `onCloth`; the
   * screen keys `useMaterialSwap` by it, so the fade starts once the new
   * cloth can be drawn. The first cloth the model shows is set, not faded.
   */
  const retexture = (wanted: readonly SlotTexture[]) => {
    const signature = wanted.map((s) => `${s.slot}=${s.url ?? ''}`).join('|');
    if (signature === applied || slots.size === 0) return;
    const fade = applied !== '';
    applied = signature;
    const loads = wanted.map(({ slot, url }) =>
      url === null
        ? Promise.resolve({ slot, texture: null as ThreeWebGpu.Texture | null })
        : tile(url).then(
            (texture) => ({ slot, texture: texture as ThreeWebGpu.Texture | null }),
            (error: unknown) => {
              // The slot keeps what it shows; the chip still records the choice.
              console.warn(`[configurator] swatch for ${slot} did not load.`, error);
              tiles.delete(url);
              return null;
            },
          ),
    );
    void Promise.all(loads).then((loaded) => {
      if (disposed || applied !== signature) return;
      for (const entry of loaded) {
        if (!entry) continue;
        if (entry.texture) renderer.initTexture(entry.texture);
        for (const material of slots.get(entry.slot) ?? []) show(material, entry.texture ?? ownMaps.get(material) ?? plain, fade);
      }
      held = fade ? signature : null;
      reporting = signature;
      invalidate();
    });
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
        const own = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Material[];
        const drawn = own.map((original) => {
          if (!original.name) return original;
          // The node version of the glTF material (WebGPURenderer's own
          // conversion, NodeLibrary.fromMaterial), with its colour read from
          // two cloth samples mixed by the blend uniform instead of one map.
          let material = [...blends.keys()].find((m) => (m as unknown as { userData: { source?: Material } }).userData.source === original);
          if (!material) {
            material = renderer.library.fromMaterial(original) as unknown as Material;
            (material as unknown as { userData: { source?: Material } }).userData = { source: original };
            const map = original.map ?? plain;
            const cloth: ClothBlend = { from: map, to: map };
            ownMaps.set(material, original.map ?? null);
            material.map = null;
            paint(material, cloth);
            blends.set(material, cloth);
            retired.push(original);
            const list = slots.get(material.name) ?? [];
            list.push(material);
            slots.set(material.name, list);
          }
          return material;
        });
        mesh.material = (Array.isArray(mesh.material) ? drawn : drawn[0]) as ThreeWebGpu.Mesh['material'];
      });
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
      // The frame after the pick was put on the model has drawn it (building
      // its material); now the fade can start. A stopped loop (reduced
      // motion) is asked for the next frame so the report still arrives.
      if (reporting !== null && reporting === applied && built) {
        latest.onCloth(reporting);
        reporting = null;
      }
      built = reporting !== null;
      if (reporting !== null) invalidate();
      // Until the screen's fade is keyed to the cloth now on the model, show the old one.
      if (held !== null && params.clothKey === held) held = null;
      blend.value = held === null ? Math.min(1, Math.max(0, params.blend())) : 0;
      light(params);
      retexture(params.slots);
    },
    dispose: () => {
      disposed = true;
      for (const pending of tiles.values()) void pending.then((texture) => texture.dispose()).catch(() => undefined);
      plain.dispose();
      for (const material of retired) material.dispose();
      pivot.traverse((node) => {
        const mesh = node as ThreeWebGpu.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose();
      });
    },
  };
};
