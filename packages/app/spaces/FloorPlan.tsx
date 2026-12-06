'use client';
import { useMemo } from 'react';
import { useColorScheme, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { mono, semantic } from '@acme/theme';
import { useInstanceStore, useLayoutSize, useStore } from '@acme/ui';
import { FloorPlanCanvas, type FloorPlanColors, type FloorPlanLight, type FloorPlanPiece } from '@acme/ui/floor-plan';
import { Text, View } from '@acme/ui/tw';
import { Photo } from '@acme/ui/Photo';
import { photoSource } from '../content/photo-source';
import { starterCatalogPhotos } from '../storefront/starter-catalog-photos';
import type { PlaceableProduct } from './placeable';
import { lightRig, planShadow, rgbHex, type LightingSetting } from '../lighting/model';
import { boxOf, overlapping, rotatedExtent, type RoomProject } from './room';

/** Theme colours are `#rrggbb` (packages/theme/tokens.ts); the alpha byte is appended. */
const withAlpha = (hex: string, alpha: number) => `${hex.slice(0, 7)}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
/** Extra reach around each footprint, in layout px, so a small piece is still easy to pick up. */
const HIT_SLOP_PX = 12;

function planColors(scheme: 'light' | 'dark'): FloorPlanColors {
  return {
    floor: semantic['surface-raised'][scheme],
    grid: semantic.border[scheme],
    wall: semantic.text[scheme],
    piece: semantic['surface-sunken'][scheme],
    pieceStroke: semantic['border-strong'][scheme],
    // Selection is the accent's job; the CTA colour belongs to the primary action.
    selected: withAlpha(semantic.accent[scheme], 0.22),
    selectedStroke: semantic.accent[scheme],
    clash: semantic.danger[scheme],
  };
}

/** The Studio+ light simulation in the plan's terms: a daylight wash from the window wall, the lamps' tint, and soft shadows. */
function planLight(setting: LightingSetting, scheme: 'light' | 'dark'): FloorPlanLight {
  const rig = lightRig(setting);
  const shadow = planShadow(rig);
  return {
    shadowX: shadow.dx,
    shadowY: shadow.dy,
    // Light: the ink of the text role; dark: black, since the dark text role is pale.
    shadowColor: withAlpha(scheme === 'dark' ? mono.black : semantic.text.light, shadow.opacity),
    wash: withAlpha(rgbHex(rig.sun.color), 0.1 + 0.18 * rig.sun.elevation),
    tint: withAlpha(rgbHex(rig.fill.sky), scheme === 'dark' ? 0.08 : 0.06),
  };
}

interface Drag {
  readonly key: string;
  /** Finger offset from the piece's centre, mm, so the piece does not jump under the finger. */
  readonly grabXMm: number;
  readonly grabYMm: number;
  /** Where the dragged centre is now; committed on release. */
  readonly xMm: number;
  readonly yMm: number;
}

/**
 * The room's floor plan: tap a piece to select it, drag it to move it. The
 * drag shows on the plan only and is committed once, on release, so a drag
 * is one edit rather than sixty. Pieces are also listed and moved with
 * buttons next to the plan (RoomEditorScreen), which is the path for
 * keyboard and screen-reader users; the plan itself is one labelled image.
 */
export function FloorPlan({
  project,
  catalog,
  selected,
  label,
  onSelect,
  onMove,
  lighting = null,
}: {
  project: RoomProject;
  catalog?: readonly PlaceableProduct[];
  /** Studio+ light simulation; null draws the plain plan. */
  lighting?: LightingSetting | null;
  selected: string | null;
  label: string;
  onSelect: (key: string | null) => void;
  onMove: (key: string, xMm: number, yMm: number) => void;
}) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { size: layout, onLayout } = useLayoutSize({ width: 0, height: 0 });
  const dragStore = useInstanceStore<{ drag: Drag | null }>(() => ({ drag: null }));
  const drag = useStore(dragStore, (s) => s.drag);
  const { size, placements } = project;
  const viewport = useWindowDimensions();
  const maxHeight = Math.max(220, Math.min(viewport.height * (viewport.width < 640 ? 0.32 : 0.54), 510));
  const width = Math.min(layout.width, maxHeight * size.widthMm / size.depthMm);
  const scale = width > 0 ? width / size.widthMm : 0;
  const clashes = overlapping(placements);
  const light = useMemo(() => (lighting ? planLight(lighting, scheme) : null), [lighting, scheme]);

  const toMm = (event: GestureResponderEvent) => ({ x: event.nativeEvent.locationX / scale, y: event.nativeEvent.locationY / scale });

  const hit = (x: number, y: number) => {
    const slop = HIT_SLOP_PX / scale;
    let nearest = null;
    let distance = Infinity;
    // Inspect topmost first. An exact hit wins over nearby targets.
    for (let i = placements.length - 1; i >= 0; i--) {
      const box = boxOf(placements[i]!);
      const dx = Math.max(box.left - x, 0, x - box.right);
      const dy = Math.max(box.top - y, 0, y - box.bottom);
      if (!dx && !dy) return placements[i]!;
      const gap = Math.hypot(dx, dy);
      if (gap <= slop && gap < distance) { nearest = placements[i]!; distance = gap; }
    }
    return nearest;
  };

  const onGrant = (event: GestureResponderEvent) => {
    if (scale <= 0) return;
    const at = toMm(event);
    const piece = hit(at.x, at.y);
    onSelect(piece?.key ?? null);
    dragStore.setState({ drag: piece ? { key: piece.key, grabXMm: at.x - piece.xMm, grabYMm: at.y - piece.yMm, xMm: piece.xMm, yMm: piece.yMm } : null });
  };
  const onMoveTouch = (event: GestureResponderEvent) => {
    const current = dragStore.getState().drag;
    if (!current || scale <= 0) return;
    const at = toMm(event);
    const piece = placements.find((p) => p.key === current.key);
    if (!piece) return;
    const extent = rotatedExtent(piece.footprint, piece.rotationDeg);
    const xMm = Math.min(size.widthMm - extent.widthMm / 2, Math.max(extent.widthMm / 2, at.x - current.grabXMm));
    const yMm = Math.min(size.depthMm - extent.depthMm / 2, Math.max(extent.depthMm / 2, at.y - current.grabYMm));
    dragStore.setState({ drag: { ...current, xMm, yMm } });
  };
  const onRelease = () => {
    const current = dragStore.getState().drag;
    dragStore.setState({ drag: null });
    const piece = current && placements.find((p) => p.key === current.key);
    if (current && piece && (piece.xMm !== current.xMm || piece.yMm !== current.yMm)) onMove(current.key, current.xMm, current.yMm);
  };

  const pieces: FloorPlanPiece[] = placements.map((p) => {
    const moving = drag?.key === p.key;
    return {
      key: p.key,
      xMm: moving ? drag.xMm : p.xMm,
      yMm: moving ? drag.yMm : p.yMm,
      widthMm: p.footprint.widthMm,
      depthMm: p.footprint.depthMm,
      rotationDeg: p.rotationDeg,
      state: p.key === selected ? 'selected' : 'idle',
      clash: clashes.has(p.key),
    };
  });

  return (
    // The plan is a large surface: its Skia canvas clips to the surface radius like any other stage.
    <View onLayout={onLayout} className="w-full items-center overflow-hidden rounded-media bg-surface-sunken">
      {width > 0 ? (
        <View
          style={{ width, height: size.depthMm * scale }}
          role="img"
          aria-label={label}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => dragStore.getState().drag !== null}
          // A drag on the plan must not scroll the page under it.
          onResponderTerminationRequest={() => dragStore.getState().drag === null}
          onResponderGrant={onGrant}
          onResponderMove={onMoveTouch}
          onResponderRelease={onRelease}
          onResponderTerminate={onRelease}
          // Touch scrolling stops only while a piece is held, so the page still scrolls over empty floor.
          className={drag ? 'touch-none select-none' : 'select-none'}
        >
          <FloorPlanCanvas roomWidthMm={size.widthMm} roomDepthMm={size.depthMm} pieces={pieces} width={width} colors={planColors(scheme)} light={light} />
          <View pointerEvents="none" aria-hidden className="absolute inset-0">
            {pieces.map((p, index) => {
              const placement = placements[index]!;
              const photo = catalog?.find((product) => product.id === placement.productId)?.photo ?? starterCatalogPhotos(placement.handle, placement.title)[0];
              const marker = Math.max(18, Math.min(62, Math.min(p.widthMm, p.depthMm) * scale * 0.85));
              return <View key={p.key} className="absolute items-center justify-center" style={{
                left: p.xMm * scale - marker / 2, top: p.yMm * scale - marker / 2, width: marker, height: marker,
              }}>
                {photo && marker >= 35 ? <Photo image={photoSource(photo)} alt="" sizes="62px" className="h-full w-full rounded-sm" /> : null}
                <View className={`absolute bottom-0 right-0 min-h-5 min-w-5 items-center justify-center rounded-full px-1 ${p.state === 'selected' ? 'bg-cta' : 'bg-surface-raised'}`}>
                  <Text className={`font-sans text-xs font-bold ${p.state === 'selected' ? 'text-on-cta' : 'text-text'}`}>{index + 1}</Text>
                </View>
              </View>;
            })}
          </View>
        </View>
      ) : (
        <View className="aspect-[4/3] w-full bg-surface-sunken" />
      )}
    </View>
  );
}
