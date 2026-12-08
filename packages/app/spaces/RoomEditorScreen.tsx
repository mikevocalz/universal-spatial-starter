'use client';
import { roomReturnToken } from '../account/room-return';
import { StorefrontSectionPhoto } from '../screens/StorefrontSectionPhoto';
import { StorefrontPage } from '../screens/StorefrontPage';
import { lazy, Suspense, useCallback, useEffect, useRef } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { useRouter } from 'solito/navigation';
import { PremiumGate } from '@acme/entitlements/react';
import { Banner, Button, Select, Switch, TextField, Textarea, useInstanceStore, useStore } from '@acme/ui';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { auth, entitlementsTransport } from '../account/auth-client';
import { contentOrigin } from '../content/origin';
import { spacesCopy } from '../copy/spaces';
import { entryPath } from '../navigation/registry';
import { ActionButton, LiveStatus, SessionSkeleton } from '../screens/account/parts';
import { RouteButton } from '../screens/account/route-button';
import { lightingCopy } from '../copy/lighting';
import { exportRoom } from '../exports/client';
import { ExportPanel } from '../exports/ExportPanel';
import { LightingControls } from '../lighting/LightingControls';
import { addRoomToBag, addUnsavedRoomToBag } from '../storefront/bag';
import { createEditorStore, editor, sizeProblems, type EditorState } from './editor-store';
import type { ImageRef } from '../content/model';
import { starterCatalogPhotos } from '../storefront/starter-catalog-photos';
import { RoomPiecePhoto } from './RoomPiecePhoto';
import { FloorPlan } from './FloorPlan';
import { fetchPlaceable, type PlaceableLoad } from './placeable';
import { ADVANCED_ROTATION_STEP, FREE_ROTATION_STEP, NUDGE_MM, emptyProject, overlapping, type MeasuredWith, type Placement, type RoomSize } from './room';
import { roomsChanged } from './rooms-changed';
import { deleteRoom, getRoom, saveRoom, type RoomsFailure } from './rooms-client';
import { LINK_TEXT } from '@acme/ui/control-look';

// The delete dialog and its motion load the first time it opens, not with the editor.
const ConfirmDestructive = lazy(() => import('@acme/ui/ConfirmDestructive').then((m) => ({ default: m.ConfirmDestructive })));

type Editor = StoreApi<EditorState>;

/** Editors handed from /spaces/new to /spaces/<id> after their first save, so the route change does not reload the room. */
const handedOver = new Map<string, Editor>();
type RoomLoad = { readonly state: 'loading' } | { readonly state: 'ready'; readonly store: Editor } | { readonly state: 'failed'; readonly failure: RoomsFailure };

/** What `/spaces/new` starts from: the AR measure screen hands over width, depth and height. */
export interface NewRoomSeed {
  readonly size?: Partial<RoomSize>;
  readonly measuredWith?: MeasuredWith;
}

const BOX = 'min-w-0 gap-4 rounded-media border border-border bg-surface p-4 md:p-6';

const clampSide = (value: number | undefined, fallback: number, max: number) => (value !== undefined && Number.isInteger(value) && value >= 1000 && value <= max ? value : fallback);

/**
 * One room: its measurements, the Skia floor plan, the pieces on it and
 * their materials. Saves to Payload (`room-projects`) as the signed-in
 * person; "Add this room to bag" sends every piece in one action.
 * `id` is a saved room's id, or "new".
 */
export function RoomEditorScreen({ id, seed }: { id: string; seed?: NewRoomSeed }) {
  const session = auth().useSession();
  const loader = useInstanceStore<{ load: RoomLoad; attempt: number }>(() => ({ load: { state: 'loading' }, attempt: 0 }));
  const load = useStore(loader, (s) => s.load);
  const attempt = useStore(loader, (s) => s.attempt);
  const signedIn = Boolean(session.user);

  useEffect(() => {
    if (!signedIn) return;
    // A session refresh signs the screen out and back in; the open room and its unsaved edits stay.
    const current = loader.getState().load;
    if (current.state === 'ready' && (id === 'new' || current.store.getState().project.id === id)) return;
    // The first save of a new room moves to /spaces/<id>; the editor that saved it carries on.
    const carried = handedOver.get(id);
    if (carried) {
      handedOver.delete(id);
      loader.setState({ load: { state: 'ready', store: carried } });
      return;
    }
    if (id === 'new') {
      const base = emptyProject(spacesCopy.nameDefault);
      const size = {
        widthMm: clampSide(seed?.size?.widthMm, base.size.widthMm, 30000),
        depthMm: clampSide(seed?.size?.depthMm, base.size.depthMm, 30000),
        heightMm: clampSide(seed?.size?.heightMm, base.size.heightMm, 8000),
      };
      loader.setState({ load: { state: 'ready', store: createEditorStore({ ...base, size, measuredWith: seed?.measuredWith ?? 'manual' }) } });
      return;
    }
    // Room ids are Postgres serials; anything else is not a room, and never reaches the URL.
    if (!/^\d+$/.test(id)) {
      loader.setState({ load: { state: 'failed', failure: 'not-found' } });
      return;
    }
    let active = true;
    loader.setState({ load: { state: 'loading' } });
    void getRoom(entitlementsTransport(), id).then((result) => {
      if (active) loader.setState({ load: result.ok ? { state: 'ready', store: createEditorStore(result.value) } : { state: 'failed', failure: result.failure } });
    });
    return () => {
      active = false;
    };
    // seed is read once, when a new room starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, signedIn, attempt, loader]);

  let body;
  if (session.isPending) body = <SessionSkeleton label={spacesCopy.loading} />;
  else if (!signedIn) body = <Notice heading={spacesCopy.signedOutHeading} body={spacesCopy.signedOutBody} href={`${entryPath('sign-in')}?from=${roomReturnToken(id, { w: seed?.size?.widthMm, d: seed?.size?.depthMm, h: seed?.size?.heightMm, measured: seed?.measuredWith })}`} action={spacesCopy.signIn} roomPreview />;
  else if (load.state === 'loading') body = <SessionSkeleton label={spacesCopy.loading} />;
  else if (load.state === 'failed' && load.failure === 'not-found') body = <Notice heading={spacesCopy.notFoundHeading} body={spacesCopy.notFoundBody} href={entryPath('spaces')} action={spacesCopy.backToSpaces} />;
  else if (load.state === 'failed') {
    body = (
      <Section aria-labelledby="room-failed" className={BOX}>
        <H2 id="room-failed" className="my-0 font-display text-2xl font-semibold text-text">{spacesCopy.loadFailedHeading}</H2>
        <P className="my-0 font-sans text-lg text-text-muted">{spacesCopy.loadFailedBody}</P>
        <ActionButton title={spacesCopy.retry} onPress={() => loader.setState((s) => ({ attempt: s.attempt + 1 }))} />
      </Section>
    );
  } else body = <RoomEditor store={load.store} />;

  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerClassName="w-full max-w-content-wide gap-10 self-center px-4 pb-24 pt-8 md:px-10">
      {/* Every state but the open editor (which titles itself with the room's name) carries the Spaces h1 on web, so the page always has one. */}
      {Platform.OS === 'web' && !(load.state === 'ready' && signedIn && !session.isPending) ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{spacesCopy.webTitle}</H1> : null}
      {body}
    </StorefrontPage>
  );
}

function Notice({ heading, body, href, action, roomPreview }: { heading: string; body: string; href: string; action: string; roomPreview?: boolean }) {
  return (
    <Section aria-labelledby="room-notice" className={BOX}>
      {roomPreview ? <StorefrontSectionPhoto asset="products/form-lounge-chair-lifestyle" className="h-40 w-full rounded-media md:h-64" sizes="(min-width: 1024px) 1000px, 100vw" /> : null}
      <H2 id="room-notice" className="my-0 font-display text-2xl font-semibold text-text">{heading}</H2>
      <P className="my-0 max-w-content-measure font-sans text-lg text-text-muted">{body}</P>
      <RouteButton href={href} title={action} />
    </Section>
  );
}

function RoomEditor({ store }: { store: Editor }) {
  const project = useStore(store, (s) => s.project);
  const selected = useStore(store, (s) => s.selected);
  const clashes = overlapping(project.placements);
  const catalog = useInstanceStore<{ load: PlaceableLoad | { state: 'loading' }; attempt: number }>(() => ({ load: { state: 'loading' }, attempt: 0 }));
  const load = useStore(catalog, (s) => s.load);
  const attempt = useStore(catalog, (s) => s.attempt);
  useEffect(() => {
    let active = true;
    catalog.setState({ load: { state: 'loading' } });
    void fetchPlaceable(contentOrigin()).then((result) => { if (active) catalog.setState({ load: result }); });
    return () => { active = false; };
  }, [catalog, attempt]);
  return (
    <>
      <View className="gap-2">
        <Link href={entryPath('spaces')}><Text className="font-sans text-sm font-semibold text-text-muted">{spacesCopy.title}</Text></Link>
        <H1 className="my-0 font-display text-4xl font-semibold text-text md:text-5xl">{spacesCopy.editorTitle(project.name)}</H1>
      </View>
      <View className="items-stretch gap-5 lg:flex-row lg:items-start">
        <View className="min-w-0 gap-4 lg:sticky lg:top-20 lg:flex-1">
          <Section aria-labelledby="room-plan" className={BOX}>
            <View className="flex-row flex-wrap items-baseline justify-between gap-2">
              <H2 id="room-plan" className="my-0 font-display text-xl font-semibold text-text">{spacesCopy.planHeading}</H2>
              <Text className="font-sans text-sm tabular-nums text-text-muted">{spacesCopy.roomSize(project.size.widthMm, project.size.depthMm)}</Text>
            </View>
            <FloorPlan
              project={project}
              catalog={load.state === 'ready' ? load.products : undefined}
              selected={selected}
              label={spacesCopy.planLabel(project.name, project.size.widthMm, project.size.depthMm, project.placements.length)}
              onSelect={(key) => editor.select(store, key)}
              onMove={(key, x, y) => editor.moveTo(store, key, x, y)}
              lighting={project.lighting}
            />
            <Text className="font-sans text-sm text-text-muted">{project.placements.length === 0 ? spacesCopy.planEmpty : spacesCopy.planHint}</Text>
          </Section>
        </View>
        <View className="min-w-0 lg:w-[42%]"><PieceList store={store} clashes={clashes} load={load} retry={() => catalog.setState((s) => ({ attempt: s.attempt + 1 }))} /></View>
      </View>
      <View className="gap-5 lg:flex-row lg:items-start">
        <View className="min-w-0 gap-5 lg:flex-1"><RoomDetails store={store} /><RoomActions store={store} /></View>
        <View className="min-w-0 gap-5 lg:w-[42%]"><RoomLightingSection store={store} /><RoomExport store={store} /></View>
      </View>
    </>
  );
}

function RoomDetails({ store }: { store: Editor }) {
  const project = useStore(store, (s) => s.project);
  const draft = useStore(store, (s) => s.sizeDraft);
  const problems = sizeProblems(draft);
  const errorFor = (field: keyof typeof draft) => problems.find((p) => p.field === field)?.message;
  return (
    <Section aria-labelledby="room-size" className={BOX}>
      <TextField surface="raised" label={spacesCopy.nameLabel} value={project.name} maxLength={120} onChangeText={(text: string) => editor.rename(store, text)} />
      <H2 id="room-size" className="my-0 font-display text-xl font-semibold text-text">{spacesCopy.sizeHeading}</H2>
      {project.measuredWith === 'ar-plane' ? <Text className="font-sans text-sm text-text-muted">{spacesCopy.measuredWithAr}</Text> : null}
      {/* Stacks again in the narrow editor column from lg, where three fields side by side ran past its edge. */}
      <View className="gap-4 sm:flex-row lg:flex-col">
        <TextField containerClassName="sm:flex-1 lg:w-full lg:flex-none" surface="raised" label={spacesCopy.widthLabel} hint={spacesCopy.lengthHint} value={draft.widthMm} error={errorFor('widthMm')} onChangeText={(text: string) => editor.setSizeDraft(store, { widthMm: text })} onBlur={() => editor.commitSize(store)} />
        <TextField containerClassName="sm:flex-1 lg:w-full lg:flex-none" surface="raised" label={spacesCopy.depthLabel} value={draft.depthMm} error={errorFor('depthMm')} onChangeText={(text: string) => editor.setSizeDraft(store, { depthMm: text })} onBlur={() => editor.commitSize(store)} />
        <TextField containerClassName="sm:flex-1 lg:w-full lg:flex-none" surface="raised" label={spacesCopy.heightLabel} value={draft.heightMm} error={errorFor('heightMm')} onChangeText={(text: string) => editor.setSizeDraft(store, { heightMm: text })} onBlur={() => editor.commitSize(store)} />
      </View>
      <Textarea label={spacesCopy.notesLabel} maxLength={2000} value={project.notes} onChangeText={(text: string) => editor.setNotes(store, text)} />
      <View className="gap-1">
        <Switch value={project.sharedWithDesigner} label={spacesCopy.shareLabel} onChange={(next) => editor.setShared(store, next)} />
        <Text className="font-sans text-sm text-text-muted">{spacesCopy.shareHint}</Text>
      </View>
    </Section>
  );
}

type CatalogState = PlaceableLoad | { state: 'loading' };
function PieceList({ store, clashes, load, retry }: { store: Editor; clashes: ReadonlySet<string>; load: CatalogState; retry: () => void }) {
  const addedKey = useRef<string | null>(null);
  const focusNewPiece = useCallback((key: string, selectId: string) => {
    if (addedKey.current !== key) return;
    addedKey.current = null;
    if (Platform.OS === 'web') document.getElementById(selectId)?.focus();
  }, []);
  const placements = useStore(store, (s) => s.project.placements);
  const selected = useStore(store, (s) => s.selected);
  const pickerOpen = useStore(store, (s) => s.pickerOpen);
  const announcement = useStore(store, (s) => s.announcement);
  return (
    <Section aria-labelledby="room-pieces" className={BOX}>
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <H2 id="room-pieces" className="my-0 font-display text-xl font-semibold text-text">{spacesCopy.piecesHeading} · {spacesCopy.roomCount(placements.length)}</H2>
        <ActionButton look={pickerOpen ? "secondary" : "primary"} title={pickerOpen ? spacesCopy.pickerClose : spacesCopy.addPiece} onPress={() => editor.openPicker(store, !pickerOpen)} />
      </View>
      {pickerOpen ? <Picker store={store} load={load} retry={retry} added={() => { addedKey.current = store.getState().selected; }} /> : null}
      <LiveStatus>{announcement ? <Text className="sr-only">{announcement}</Text> : null}</LiveStatus>
      <View role="list" className="gap-3">
        {placements.map((piece, index) => (
          <PieceRow key={piece.key} focusNewPiece={focusNewPiece} number={index + 1} photo={(load.state === 'ready' ? load.products.find(p => p.id === piece.productId)?.photo : null) ?? starterCatalogPhotos(piece.handle, piece.title)[0]} store={store} piece={piece} selected={piece.key === selected} clash={clashes.has(piece.key)} />
        ))}
      </View>
    </Section>
  );
}

function PieceRow({ store, piece, selected, clash, photo, number, focusNewPiece }: { focusNewPiece: (key: string, selectId: string) => void; photo?: ImageRef | null; number: number; store: Editor; piece: Placement; selected: boolean; clash: boolean }) {
  const router = useRouter();
  const selectId = `room-piece-${piece.key}`;
  useEffect(() => focusNewPiece(piece.key, selectId), [focusNewPiece, piece.key, selectId]);
  // Studio+ finishes are listed for everyone; saving one into a room needs Studio+ (checked on the server).
  const options = piece.materials.map((m) => ({ value: m.key, label: m.premium ? spacesCopy.premiumOption(m.name) : m.name }));
  const premiumPicked = piece.materials.some((m) => m.key === piece.materialKey && m.premium);
  /** Runs an edit, then says where the piece is now. */
  const act = (run: () => void) => {
    run();
    const moved = store.getState().project.placements.find((p) => p.key === piece.key);
    if (moved) editor.announce(store, `${moved.title}: ${spacesCopy.position(moved.xMm, moved.yMm, moved.rotationDeg)}`);
  };
  return (
    <View role="listitem" className={`gap-3 rounded-media border px-4 py-3 ${selected ? 'border-accent bg-surface-raised' : 'border-border bg-surface'}`}>
      <Pressable id={selectId} role="button" aria-pressed={selected} onPress={() => editor.select(store, selected ? null : piece.key)} className="min-h-11 flex-row items-center gap-3 rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <RoomPiecePhoto image={photo} className="h-20 w-16" sizes="64px" />
        <View className="min-w-0 flex-1 gap-1">
        <Text className="font-display text-lg font-semibold text-text">{spacesCopy.pieceNumber(number, piece.title)}</Text>
        {selected ? <Text className="font-sans text-sm font-semibold text-accent">{spacesCopy.selected}</Text> : null}
        <Text className="font-sans text-sm tabular-nums text-text-muted">{spacesCopy.position(piece.xMm, piece.yMm, piece.rotationDeg)}</Text>
        {clash ? <Text className="font-sans text-sm font-semibold text-danger">{spacesCopy.overlaps}</Text> : null}</View>
      </Pressable>
      {selected ? (
        <View className="gap-3">
          {options.length > 0 ? <Select label={spacesCopy.materialLabel} options={options} value={piece.materialKey} onValueChange={(value: string) => editor.setMaterial(store, piece.key, value)} /> : null}
          {premiumPicked ? <Text className="font-sans text-sm text-text-muted">{spacesCopy.premiumPicked}</Text> : null}
          <View className="flex-row flex-wrap gap-2">
            <Small label={spacesCopy.moveLeft} onPress={() => act(() => editor.nudge(store, piece.key, -NUDGE_MM, 0))} />
            <Small label={spacesCopy.moveRight} onPress={() => act(() => editor.nudge(store, piece.key, NUDGE_MM, 0))} />
            <Small label={spacesCopy.moveUp} onPress={() => act(() => editor.nudge(store, piece.key, 0, -NUDGE_MM))} />
            <Small label={spacesCopy.moveDown} onPress={() => act(() => editor.nudge(store, piece.key, 0, NUDGE_MM))} />
            <Small label={spacesCopy.turnLeft} onPress={() => act(() => editor.rotate(store, piece.key, -FREE_ROTATION_STEP))} />
            <Small label={spacesCopy.turnRight} onPress={() => act(() => editor.rotate(store, piece.key, FREE_ROTATION_STEP))} />
          </View>
          <PremiumGate
            entitlement="studio_plus"
            feature="advanced-editor"
            onOpenPlans={() => router.push(entryPath('account-membership-plans'))}
            pending={<Text className="font-sans text-sm text-text-muted">{spacesCopy.fineChecking}</Text>}
            locked={({ verifying, openPaywall }) => (
              <Pressable role="button" onPress={verifying ? undefined : openPaywall} aria-disabled={verifying} className="min-h-11 justify-center self-start rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                <Text className={`font-sans text-sm font-semibold ${LINK_TEXT}`}>{verifying ? spacesCopy.fineChecking : spacesCopy.fineLocked}</Text>
              </Pressable>
            )}
          >
            <View className="flex-row flex-wrap gap-2">
              <Small label={spacesCopy.turnFineLeft} onPress={() => act(() => editor.rotate(store, piece.key, -ADVANCED_ROTATION_STEP, ADVANCED_ROTATION_STEP))} />
              <Small label={spacesCopy.turnFineRight} onPress={() => act(() => editor.rotate(store, piece.key, ADVANCED_ROTATION_STEP, ADVANCED_ROTATION_STEP))} />
            </View>
          </PremiumGate>
          <Small
            label={spacesCopy.remove}
            onPress={() => {
              editor.remove(store, piece.key);
              editor.announce(store, spacesCopy.removed(piece.title));
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

function Small({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Button title={label} onPress={onPress} variant="outline" size="sm" />
  );
}

const PAGE_SIZE = 4;
function Picker({ store, load, retry, added }: { store: Editor; load: CatalogState; retry: () => void; added: () => void }) {
  const local = useInstanceStore(() => ({ query: '', page: 0, full: false }));
  const { query, page, full } = useStore(local, (s) => s);
  const term = query.trim().toLowerCase();
  const matches = load.state === 'ready' ? load.products.filter((p) => (p.title + ' ' + p.collection).toLowerCase().includes(term)) : [];
  const start = page * PAGE_SIZE;
  return (
    <View role="group" aria-label={spacesCopy.pickerHeading} className="gap-4">
      <Text className="font-display text-xl font-semibold text-text">{spacesCopy.pickerHeading}</Text>
      {full ? <Banner tone="info" title={spacesCopy.pickerFull} /> : null}
      {load.state === 'loading' ? <Text aria-busy className="font-sans text-sm text-text-muted">{spacesCopy.pickerLoading}</Text> : null}
      {load.state === 'error' ? <Banner tone="info" title={spacesCopy.pickerFailed} /> : null}
      {load.state === 'error' ? <ActionButton look="secondary" title={spacesCopy.retry} onPress={retry} /> : null}
      {load.state === 'ready' && !load.products.length ? <Text className="font-sans text-sm text-text-muted">{spacesCopy.pickerEmpty}</Text> : null}
      {load.state === 'ready' && load.products.length > 0 ? <>
        <TextField label={spacesCopy.searchPieces} placeholder={spacesCopy.searchHint} value={query} onChangeText={(value: string) => local.setState({ query: value, page: 0 })} />
        {matches.length === 0 ? <View className="items-start gap-2"><Text className="font-sans text-sm text-text-muted">{spacesCopy.noMatches}</Text><Small label={spacesCopy.clearSearch} onPress={() => local.setState({ query: '', page: 0 })} /></View> : null}
        <View role="list" className="flex-row flex-wrap justify-between gap-y-4">
          {matches.slice(start, start + PAGE_SIZE).map((product) => (
            <View role="listitem" key={product.id} className="w-[48%] min-w-0">
              <Pressable role="button" aria-label={spacesCopy.addProduct(product.title)} onPress={() => {
                if (editor.add(store, product)) { added(); editor.announce(store, spacesCopy.added(product.title)); }
                else local.setState({ full: true });
              }} className="h-full gap-2 rounded-control border border-border bg-surface-raised p-2 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                <RoomPiecePhoto image={product.photo} className="aspect-[4/5] w-full" sizes="(min-width: 1024px) 220px, 44vw" />
                <Text className="font-display text-base font-semibold text-text">{product.title}</Text>
                <Text className="font-sans text-sm text-text-muted">{spacesCopy.footprint(product.footprint.widthMm, product.footprint.depthMm)}</Text>
                <Text className="mt-auto pt-1 font-sans text-sm font-semibold text-text">{spacesCopy.addToRoom} +</Text>
              </Pressable>
            </View>
          ))}
        </View>
        {matches.length > PAGE_SIZE ? <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Button title={spacesCopy.previous} size="sm" variant="outline" disabled={page === 0} onPress={() => local.setState({ page: page - 1 })} />
          <Text aria-live="polite" className="font-sans text-sm text-text-muted">{spacesCopy.catalogRange(start + 1, Math.min(start + PAGE_SIZE, matches.length), matches.length)}</Text>
          <Button title={spacesCopy.next} size="sm" variant="outline" disabled={start + PAGE_SIZE >= matches.length} onPress={() => local.setState({ page: page + 1 })} />
        </View> : null}
      </> : null}
    </View>
  );
}

function RoomActions({ store }: { store: Editor }) {
  const router = useRouter();
  const projectId = useStore(store, (s) => s.project.id);
  const dirty = useStore(store, (s) => s.dirty);
  const save = useStore(store, (s) => s.save);
  const bag = useStore(store, (s) => s.bag);
  const draft = useStore(store, (s) => s.sizeDraft);
  const placementCount = useStore(store, (s) => s.project.placements.length);
  const local = useInstanceStore<{ confirm: boolean; dialogLoaded: boolean; bagNote: string | null; deleteError: string | null }>(() => ({
    confirm: false,
    dialogLoaded: false,
    bagNote: null,
    deleteError: null,
  }));
  const confirm = useStore(local, (s) => s.confirm);
  // Once opened, the dialog stays mounted so it can close with its own exit.
  const dialogLoaded = useStore(local, (s) => s.dialogLoaded);
  const bagNote = useStore(local, (s) => s.bagNote);
  const deleteError = useStore(local, (s) => s.deleteError);
  const sizeOk = sizeProblems(draft).length === 0;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Saves the room; answers its id once the server holds this version, else null. */
  const onSave = async (): Promise<string | null> => {
    if (store.getState().save.kind === 'saving' || !editor.commitSize(store)) return null;
    const { project: sent, version } = store.getState();
    store.setState({ save: { kind: 'saving' } });
    const result = await saveRoom(entitlementsTransport(), sent);
    if (!result.ok) {
      store.setState({ save: { kind: 'failed', reason: result.failure === 'not-found' ? 'server' : result.failure, message: result.message } });
      return null;
    }
    editor.saved(store, result.value, version);
    roomsChanged();
    // Only while this editor is still on screen: leaving mid-save must not pull the customer back.
    if (sent.id === null && result.value.id && mounted.current) {
      handedOver.set(result.value.id, store);
      router.replace(`/spaces/${result.value.id}`);
    }
    return result.value.id;
  };

  const onBag = async () => {
    if (store.getState().bag.kind === 'adding') return;
    const { placements } = store.getState().project;
    if (placements.length === 0) return local.setState({ bagNote: spacesCopy.bagEmptyRoom });
    if (placements.some((p) => p.materialKey === '')) return local.setState({ bagNote: spacesCopy.noMaterial });
    local.setState({ bagNote: null });
    // The bag adds the room the server holds, so unsaved changes are saved first.
    const { dirty: unsaved, project } = store.getState();
    const roomId = unsaved || project.id === null ? await onSave() : project.id;
    if (!roomId) {
      // A save refused for a membership reason (the Free room cap, a Studio+ finish or
      // setting) or an ended session must not keep the pieces out of the bag: the
      // catalogue read is public and the bag works for guests.
      const refused = store.getState().save;
      if (refused.kind !== 'failed' || !['limit', 'premium-materials', 'lighting', 'signed-out'].includes(refused.reason)) return;
      store.setState({ bag: { kind: 'adding' } });
      try {
        const outcome = await addUnsavedRoomToBag(contentOrigin(), store.getState().project.placements);
        if (outcome.ok) store.setState({ bag: { kind: 'done', added: outcome.added, refused: outcome.skipped.length } });
        else {
          store.setState({ bag: { kind: 'idle' } });
          local.setState({ bagNote: outcome.reason });
        }
      } catch {
        store.setState({ bag: { kind: 'idle' } });
        local.setState({ bagNote: spacesCopy.bagFailed });
      }
      return;
    }
    store.setState({ bag: { kind: 'adding' } });
    try {
      // M6: the saved room's pieces, each in its material's Medusa variant, as cart lines in one action.
      const outcome = await addRoomToBag(roomId);
      if (outcome.ok) store.setState({ bag: { kind: 'done', added: outcome.added, refused: outcome.skipped.length } });
      else {
        store.setState({ bag: { kind: 'idle' } });
        local.setState({ bagNote: outcome.reason });
      }
    } catch {
      store.setState({ bag: { kind: 'idle' } });
      local.setState({ bagNote: spacesCopy.bagFailed });
    }
  };

  const onDelete = async () => {
    const id = store.getState().project.id;
    if (!id) return;
    const result = await deleteRoom(entitlementsTransport(), id);
    if (!result.ok) {
      local.setState({ deleteError: spacesCopy.deleteFailed });
      throw new Error(spacesCopy.deleteFailed);
    }
    local.setState({ confirm: false });
    roomsChanged();
    router.replace(entryPath('spaces'));
  };

  const saveText = save.kind === 'saving' ? spacesCopy.saving : save.kind === 'saved' && !dirty ? spacesCopy.saved : dirty ? spacesCopy.unsaved : null;

  return (
    <Section aria-label={spacesCopy.save} className={BOX}>
      <View className="gap-3">
        <ActionButton fullWidth title={save.kind === 'saving' ? spacesCopy.saving : spacesCopy.save} loading={save.kind === 'saving'} disabled={!sizeOk || (!dirty && projectId !== null)} onPress={() => void onSave()} />
        <ActionButton fullWidth look="secondary" title={bag.kind === 'adding' ? spacesCopy.addingToBag : spacesCopy.addRoomToBag(placementCount)} loading={bag.kind === 'adding'} onPress={() => void onBag()} />
      </View>
      <LiveStatus>
        {saveText ? <Text className="font-sans text-sm text-text-muted">{saveText}</Text> : null}
        {!sizeOk ? <Text className="font-sans text-sm text-danger">{spacesCopy.sizeInvalid}</Text> : null}
        {save.kind === 'failed' ? (
          <Banner
            tone="danger"
            live="alert"
            title={spacesCopy.saveFailed[save.reason]}
            description={save.reason === 'invalid' ? save.message : undefined}
            action={
              save.reason === 'signed-out' ? (
                <Link href={entryPath('sign-in')}><Text className={`font-sans text-base font-semibold ${LINK_TEXT}`}>{spacesCopy.signIn}</Text></Link>
              ) : save.reason === 'limit' || save.reason === 'premium-materials' || save.reason === 'lighting' ? (
                <Link href={entryPath('account-membership-plans')}><Text className={`font-sans text-base font-semibold ${LINK_TEXT}`}>{spacesCopy.limitAction}</Text></Link>
              ) : undefined
            }
          />
        ) : null}
        {bagNote ? <Text className="font-sans text-sm text-danger">{bagNote}</Text> : null}
        {bag.kind === 'done' ? (
          <View className="flex-row flex-wrap items-center gap-3">
            <Text className="font-sans text-sm text-text">{spacesCopy.addedToBag(bag.added)}</Text>
            {bag.refused > 0 ? <Text className="font-sans text-sm text-danger">{spacesCopy.bagRefused(bag.refused)}</Text> : null}
            <Link href={entryPath('bag')}><Text className={`font-sans text-sm font-semibold ${LINK_TEXT}`}>{spacesCopy.viewBag}</Text></Link>
          </View>
        ) : null}
      </LiveStatus>
      {projectId ? (
        <>
          <ActionButton look="secondary" title={spacesCopy.deleteRoom} onPress={() => local.setState({ confirm: true, dialogLoaded: true, deleteError: null })} />
          {dialogLoaded ? <Suspense fallback={null}>
          <ConfirmDestructive
            open={confirm}
            title={spacesCopy.deleteTitle}
            consequences={spacesCopy.deleteConsequences}
            confirmText={spacesCopy.deleteConfirmText}
            confirmLabel={spacesCopy.deleteConfirm}
            onConfirm={onDelete}
            onClose={() => local.setState({ confirm: false })}
          />
          </Suspense> : null}
          {deleteError ? <Text className="font-sans text-sm text-danger">{deleteError}</Text> : null}
        </>
      ) : null}
    </Section>
  );
}

function RoomLightingSection({ store }: { store: Editor }) {
  const router = useRouter();
  const lighting = useStore(store, (s) => s.project.lighting);
  return (
    <Section aria-labelledby="room-lighting" className={BOX}>
      <H2 id="room-lighting" className="my-0 font-display text-xl font-semibold text-text">{lightingCopy.heading}</H2>
      <P className="my-0 font-sans text-base text-text-muted">{spacesCopy.lightingIntro}</P>
      <PremiumGate
        entitlement="studio_plus"
        feature="lighting"
        onOpenPlans={() => router.push(entryPath('account-membership-plans'))}
        pending={<Text className="font-sans text-sm text-text-muted">{lightingCopy.checking}</Text>}
        locked={({ verifying, openPaywall }) => (
          <Pressable role="button" onPress={verifying ? undefined : openPaywall} aria-disabled={verifying} className="min-h-11 justify-center self-start rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <Text className={`font-sans text-sm font-semibold ${LINK_TEXT}`}>{verifying ? lightingCopy.checking : lightingCopy.locked}</Text>
          </Pressable>
        )}
      >
        <LightingControls value={lighting} onChange={(next) => editor.setLighting(store, next)} />
      </PremiumGate>
    </Section>
  );
}

function RoomExport({ store }: { store: Editor }) {
  const projectId = useStore(store, (s) => s.project.id);
  const dirty = useStore(store, (s) => s.dirty);
  return (
    <Section aria-labelledby="room-export" className={BOX}>
      <H2 id="room-export" className="my-0 font-display text-xl font-semibold text-text">{spacesCopy.exportHeading}</H2>
      <P className="my-0 font-sans text-base text-text-muted">{spacesCopy.exportIntro}</P>
      <ExportPanel
        disabled={projectId === null}
        note={projectId === null || dirty ? spacesCopy.exportUnsaved : undefined}
        run={(resolution) => exportRoom(entitlementsTransport(), projectId ?? '', resolution)}
      />
    </Section>
  );
}
