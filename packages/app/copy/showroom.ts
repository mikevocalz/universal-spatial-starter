/**
 * Showroom copy. W5 moves this object into the `showroom` Payload global; until then
 * this file is the only place these strings live. Copy deck:
 * docs/design/COPY.md, "Tab roots and header actions".
 */

export const showroomCopy = {
  title: 'Showroom',
  emptyHeading: 'No rooms on show yet',
  emptyBody: 'Showroom rooms set the collection at full size, to walk through on screen or in a headset.',
  emptyAction: 'Browse the shop',

  intro: 'Rooms our designers have set with the collection. Walk through each one, then see any piece in 3D or in your own room.',
  openTour: 'Open room tour',
  roomLink: (title: string) => `Open ${title}`,
  pieceCount: (n: number) => (n === 1 ? '1 piece' : `${n} pieces`),
  tourHeading: 'Room tour',
  tourStop: (n: number, total: number) => `Stop ${n} of ${total}`,
  piecesHeading: 'In this room',
  inThreeD: 'In 3D',
  pieceModel: (title: string) => `${title} in 3D`,
  modelUnavailable: 'This piece’s 3D model shows on the web and in the app on a phone with AR.',
  configure: 'Choose materials',
  viewProduct: 'View the piece',
  headsetNote: 'On a headset, each piece stands at full size in front of you. Look at it from any side.',
  missingHeading: 'This room is not on show',
  missingBody: 'It may have closed. The other rooms are in the Showroom.',
  backToShowroom: 'Back to the Showroom',

  // W9 Studio+: premium immersive presentations.
  premiumBadge: 'Studio+ presentation',
  premiumNote: 'Every piece in this room is in the shop for everyone. Stepping into the room in 3D is part of Studio+.',
  premiumLocked: 'Step into this room with Studio+',
  checking: 'Checking your membership',
  opening: 'Opening the room',
  openFailed: {
    'signed-out': 'Sign in to step into this room.',
    entitlement: 'This presentation is part of Studio+.',
    'not-found': 'This room is not on show any more.',
    offline: 'You are offline. Try again when you are connected.',
    server: 'The room did not open. Try again.',
  },
} as const;
