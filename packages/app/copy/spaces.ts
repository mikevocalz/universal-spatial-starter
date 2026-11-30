/**
 * Spaces copy. W5 moves this object into the `spaces` Payload global; until then
 * this file is the only place these strings live. Copy deck:
 * docs/design/COPY.md, "Tab roots and header actions".
 */

import { formatFeetInches as ft } from '../spaces/room';

const pieces = (n: number) => (n === 1 ? '1 piece' : `${n} pieces`);

export const spacesCopy = {
  title: 'Spaces',
  emptyHeading: 'No rooms yet',
  emptyBody: 'A space is a room you are furnishing: its measurements, the pieces placed in it and the materials chosen. Rooms you save are kept here.',
  emptyAction: 'Browse the shop',

  signedOutHeading: 'Sign in to keep your rooms',
  signedOutBody: 'Rooms are saved to your account, so a plan you start on your phone opens on the web and on a tablet.',
  signIn: 'Sign in',
  loading: 'Loading your rooms',
  loadFailedHeading: 'Your rooms did not load',
  loadFailedBody: 'Check your connection and try again. Nothing you saved is lost.',
  retry: 'Try again',

  listHeading: 'Your rooms',
  newRoom: 'Start a room',
  newRoomHint: 'Enter the room’s width, depth and ceiling height. A tape measure is enough.',
  measureRoom: 'Measure with the camera',
  measureRoomHint: 'Tap the corners of the floor in AR and the width and depth are filled in.',
  sharedBadge: 'Shared with a designer',
  limitHeading: 'Your free room is in use',
  limitBody: 'A free account keeps one room. Studio+ keeps as many as you like. Shopping never needs a membership.',
  limitAction: 'See Studio+',
  limitChecking: 'Checking your membership',

  editorTitle: (name: string) => name || 'New room',
  nameLabel: 'Room name',
  nameDefault: 'Living room',
  sizeHeading: 'Measurements',
  widthLabel: 'Width',
  depthLabel: 'Depth',
  heightLabel: 'Ceiling height',
  lengthHint: 'Feet and inches, for example 13′ 6″',
  measuredWithAr: 'Width and depth were measured in AR. Check them with a tape before you order.',
  planHeading: 'Floor plan',
  planLabel: (name: string, widthMm: number, depthMm: number, count: number) =>
    `Floor plan of ${name || 'the room'}, ${ft(widthMm)} by ${ft(depthMm)}, ${pieces(count)}. The list below the plan moves and turns each piece.`,
  planHint: 'Tap a piece to select it and drag it to move it. A red outline means two pieces overlap.',
  planEmpty: 'The room is empty. Add the first piece.',
  roomSize: (widthMm: number, depthMm: number) => `${ft(widthMm)} wide, ${ft(depthMm)} deep`,

  piecesHeading: 'Pieces',
  addPiece: 'Add a piece',
  pickerHeading: 'Add a piece to the room',
  pickerClose: 'Close',
  pickerLoading: 'Loading the collection',
  pickerFailed: 'The collection did not load.',
  pickerEmpty: 'No pieces with measurements are published yet.',
  pickerFull: 'This room holds as many pieces as a plan can show.',
  footprint: (w: number, d: number) => `${ft(w)} × ${ft(d)}`,
  select: (title: string) => `Select ${title}`,
  selected: 'Selected',
  materialLabel: 'Material',
  moveLeft: 'Move left 2″',
  moveRight: 'Move right 2″',
  moveUp: 'Move back 2″',
  moveDown: 'Move forward 2″',
  turnLeft: 'Turn left 90°',
  turnRight: 'Turn right 90°',
  turnFineLeft: 'Turn left 15°',
  turnFineRight: 'Turn right 15°',
  fineLocked: 'Turn in 15° steps with Studio+',
  fineChecking: 'Checking your membership',
  remove: 'Remove',
  position: (x: number, y: number, r: number) => `Centre ${ft(x)} from the left wall and ${ft(y)} from the back wall, turned ${r}°`,
  overlaps: 'Overlaps another piece',

  notesLabel: 'Notes for your designer',
  shareLabel: 'Share this room with a designer',
  shareHint: 'Designers and sales associates can open the room to prepare a quote. Turn it off at any time.',

  save: 'Save room',
  saving: 'Saving',
  saved: 'Saved',
  unsaved: 'Unsaved changes',
  saveFailed: {
    'signed-out': 'Your session ended. Sign in again to save this room.',
    limit: 'A free account keeps one room. Studio+ keeps as many as you like.',
    invalid: 'The room could not be saved as it is.',
    offline: 'You are offline. The room stays on this screen until you save again.',
    server: 'The room could not be saved. Try again.',
  },
  sizeInvalid: 'Fix the measurements before saving.',

  addRoomToBag: 'Add this room to bag',
  addingToBag: 'Adding',
  addedToBag: (n: number) => `${pieces(n)} added to your bag.`,
  bagRefused: (n: number) => `${n === 1 ? 'One line' : `${n} lines`} could not be added in full.`,
  bagEmptyRoom: 'Add a piece before adding the room to your bag.',
  noMaterial: 'Pick a material for every piece first.',
  viewBag: 'View bag',

  deleteRoom: 'Delete room',
  deleteTitle: 'Delete this room?',
  deleteConsequences: ['The floor plan and every placed piece are removed.', 'Pieces already in your bag stay there.'],
  deleteConfirmText: 'DELETE',
  deleteConfirm: 'Delete room',
  deleteFailed: 'The room was not deleted. Try again.',
  notFoundHeading: 'This room is not here',
  notFoundBody: 'It may have been deleted, or it belongs to another account.',
  backToSpaces: 'Back to Spaces',
} as const;
