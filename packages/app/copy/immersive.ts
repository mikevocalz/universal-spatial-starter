/**
 * Immersive workspace copy (`/immersive`, the lab that shows one object on an
 * orbit).
 * Copy deck: docs/design/COPY.md, "Shop, Search, the 404 and the shell".
 */

export const immersiveCopy = {
  title: 'In the round',
  purpose: 'One object on a slow orbit. Open Orbit Lab, then tap it to change its material.',
  panel: 'Orbit Lab',
  open: 'Open Orbit Lab',
  close: 'Close Orbit Lab',
  hostedBeside: 'On a headset these controls open in their own window beside the stage.',
  hostedInline: 'In a browser the controls stay here, beside the stage.',
  stageLabel: 'Orbit stage',
  stageLoading: 'Loading the Orbit Lab…',
  stageUnavailable: 'Couldn’t load the Orbit Lab. Close it and try again.',
  stageHeading: 'One object, ready to turn',
  stageBody: 'Open Orbit Lab to turn it and try another material.',
} as const;
