/** Design export copy (Studio+ `hires-export`, W9), for rooms and configured pieces. */
export const exportsCopy = {
  standard: 'Download',
  high: 'Download high resolution',
  standardHint: '1600 px wide, for a screen or a letter-size print.',
  highHint: '4800 px wide at 300 DPI, for a tabloid or A3 print.',
  highLocked: 'High-resolution downloads come with Studio+',
  checking: 'Checking your membership',
  working: 'Preparing your file',
  saved: 'Your file is ready.',
  cancelled: 'Download cancelled.',
  failed: {
    'signed-out': 'Sign in to download.',
    entitlement: 'High-resolution downloads need Studio+.',
    'not-found': 'This is not available any more.',
    offline: 'You are offline. Try again when you are connected.',
    server: 'The file could not be made. Try again.',
    save: 'The file was made but could not be saved on this device. Check its storage and try again.',
  },
  signIn: 'Sign in',
  unsaved: 'Save the room first: the download shows the room as it was last saved.',
} as const;
