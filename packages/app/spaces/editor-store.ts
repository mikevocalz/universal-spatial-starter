// The room editor's state and the edits it allows. A vanilla zustand store
// per open editor (useInstanceStore), so two editors never share a room.
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { PlaceableProduct } from './placeable.ts';
import {
  FREE_ROTATION_STEP,
  MAX_PLACEMENTS,
  ROOM_MAX_HEIGHT_MM,
  dropPoint,
  formatFeetInches,
  keepInside,
  parseFeetInches,
  refit,
  sideProblem,
  snapRotation,
  type Placement,
  type RoomLighting,
  type RoomProject,
  type RoomSize,
} from './room.ts';

export type SaveState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'saving' }
  | { readonly kind: 'saved'; readonly at: string }
  | { readonly kind: 'failed'; readonly reason: 'signed-out' | 'limit' | 'premium-materials' | 'lighting' | 'invalid' | 'offline' | 'server'; readonly message?: string };

export type BagState = { readonly kind: 'idle' } | { readonly kind: 'adding' } | { readonly kind: 'done'; readonly added: number; readonly refused: number };

/** Text in the size fields, in feet and inches, kept as typed so a half-entered length is not thrown away. */
export interface SizeDraft {
  readonly widthMm: string;
  readonly depthMm: string;
  readonly heightMm: string;
}

export interface EditorState {
  readonly project: RoomProject;
  readonly sizeDraft: SizeDraft;
  readonly selected: string | null;
  /** Unsaved edits since the last load or save. */
  readonly dirty: boolean;
  readonly save: SaveState;
  readonly bag: BagState;
  readonly pickerOpen: boolean;
  /** Bumped by every edit, size text included; a save compares it to tell whether the customer kept editing. */
  readonly version: number;
  /** The last move, turn, add or removal, for the screen reader live region. */
  readonly announcement: string;
}

const draftOf = (size: RoomSize): SizeDraft => ({ widthMm: formatFeetInches(size.widthMm), depthMm: formatFeetInches(size.depthMm), heightMm: formatFeetInches(size.heightMm) });

export function createEditorStore(project: RoomProject): StoreApi<EditorState> {
  return createStore<EditorState>(() => ({ project, sizeDraft: draftOf(project.size), selected: null, dirty: false, save: { kind: 'idle' }, bag: { kind: 'idle' }, pickerOpen: project.id === null && project.placements.length === 0, version: 0, announcement: '' }));
}

type Store = StoreApi<EditorState>;

const edit = (store: Store, fn: (project: RoomProject) => RoomProject) =>
  store.setState((s) => ({ project: fn(s.project), dirty: true, version: s.version + 1, save: s.save.kind === 'saving' ? s.save : { kind: 'idle' }, bag: { kind: 'idle' } }));

const editPiece = (store: Store, key: string, fn: (p: Placement, project: RoomProject) => Placement) =>
  edit(store, (project) => ({ ...project, placements: project.placements.map((p) => (p.key === key ? fn(p, project) : p)) }));

let counter = 0;
const freshKey = () => `n${Date.now().toString(36)}${(counter++).toString(36)}`;

export const editor = {
  rename(store: Store, name: string) {
    edit(store, (p) => ({ ...p, name }));
  },
  setNotes(store: Store, notes: string) {
    edit(store, (p) => ({ ...p, notes }));
  },
  /** Records the size text as typed. Nothing moves until the field is left (`commitSize`), so a half-typed length never shrinks the room. */
  setSizeDraft(store: Store, patch: Partial<SizeDraft>) {
    store.setState((s) => ({ sizeDraft: { ...s.sizeDraft, ...patch }, version: s.version + 1, dirty: true }));
  },
  /** Applies the size fields once all three are valid, refitting pieces inside the new walls. */
  commitSize(store: Store): boolean {
    const draft = store.getState().sizeDraft;
    if (sizeProblems(draft).length > 0) return false;
    const size = { widthMm: parseFeetInches(draft.widthMm)!, depthMm: parseFeetInches(draft.depthMm)!, heightMm: parseFeetInches(draft.heightMm)! };
    const current = store.getState().project.size;
    if (size.widthMm !== current.widthMm || size.depthMm !== current.depthMm || size.heightMm !== current.heightMm) edit(store, (p) => refit(p, size));
    return true;
  },
  announce(store: Store, announcement: string) {
    store.setState({ announcement });
  },
  setShared(store: Store, sharedWithDesigner: boolean) {
    edit(store, (p) => ({ ...p, sharedWithDesigner }));
  },
  /** The room's simulated light (Studio+); null turns it off. */
  setLighting(store: Store, lighting: RoomLighting | null) {
    edit(store, (p) => ({ ...p, lighting }));
  },
  select(store: Store, key: string | null) {
    store.setState({ selected: key });
  },
  openPicker(store: Store, open: boolean) {
    store.setState({ pickerOpen: open });
  },
  /** Adds a piece in its first standard material (a Studio+ finish only when it has nothing else) at the next free drop point. False when the room is full. */
  add(store: Store, product: PlaceableProduct): boolean {
    const { project } = store.getState();
    if (project.placements.length >= MAX_PLACEMENTS) return false;
    const key = freshKey();
    const at = dropPoint(project.size, project.placements, product.footprint);
    const piece: Placement = {
      key,
      productId: product.id,
      handle: product.handle,
      title: product.title,
      materialKey: (product.materials.find((m) => !m.premium) ?? product.materials[0])?.key ?? '',
      materials: product.materials,
      footprint: product.footprint,
      rotationDeg: 0,
      ...at,
    };
    edit(store, (p) => ({ ...p, placements: [...p.placements, piece] }));
    store.setState({ selected: key, pickerOpen: false });
    return true;
  },
  remove(store: Store, key: string) {
    edit(store, (p) => ({ ...p, placements: p.placements.filter((x) => x.key !== key) }));
    store.setState((s) => ({ selected: s.selected === key ? null : s.selected }));
  },
  /** Moves a piece's centre to (x, y), kept inside the walls. */
  moveTo(store: Store, key: string, xMm: number, yMm: number) {
    editPiece(store, key, (p, project) => ({ ...p, ...keepInside(project.size, p.footprint, p.rotationDeg, xMm, yMm) }));
  },
  nudge(store: Store, key: string, dxMm: number, dyMm: number) {
    const piece = store.getState().project.placements.find((p) => p.key === key);
    if (piece) editor.moveTo(store, key, piece.xMm + dxMm, piece.yMm + dyMm);
  },
  /** Turns a piece by `byDeg`, snapped to `step` (90 for Free, 15 with Studio+). */
  rotate(store: Store, key: string, byDeg: number, step = FREE_ROTATION_STEP) {
    editPiece(store, key, (p, project) => {
      const rotationDeg = snapRotation(p.rotationDeg + byDeg, step);
      return { ...p, rotationDeg, ...keepInside(project.size, p.footprint, rotationDeg, p.xMm, p.yMm) };
    });
  },
  setMaterial(store: Store, key: string, materialKey: string) {
    editPiece(store, key, (p) => ({ ...p, materialKey }));
  },
  /**
   * After a save: the server's copy becomes the room, unless the customer
   * kept editing meanwhile (`sentVersion` is the version the save carried).
   * The server gives placements new row ids; the selection follows its
   * piece by position, which the server keeps.
   */
  saved(store: Store, project: RoomProject, sentVersion: number) {
    store.setState((s) => {
      const editedDuringSave = s.version !== sentVersion;
      if (editedDuringSave) return { project: { ...s.project, id: project.id, updatedAt: project.updatedAt }, dirty: true, save: { kind: 'saved', at: project.updatedAt ?? '' } };
      const index = s.project.placements.findIndex((p) => p.key === s.selected);
      return {
        project,
        sizeDraft: draftOf(project.size),
        selected: index >= 0 ? (project.placements[index]?.key ?? null) : null,
        dirty: false,
        save: { kind: 'saved', at: project.updatedAt ?? '' },
      };
    });
  },
};

export function sizeProblems(draft: SizeDraft): { field: keyof SizeDraft; message: string }[] {
  const out: { field: keyof SizeDraft; message: string }[] = [];
  const check = (field: keyof SizeDraft, max?: number) => {
    const problem = sideProblem(parseFeetInches(draft[field]) ?? Number.NaN, max);
    if (problem) out.push({ field, message: problem });
  };
  check('widthMm');
  check('depthMm');
  check('heightMm', ROOM_MAX_HEIGHT_MM);
  return out;
}
