// Stands in for expo-gl, which this app does not install.
//
// nitro-canvas-in-Vision's GLES3Producer (the three.js/WebGL2 panel producer)
// requires expo-gl inside its attach() method. Metro resolves every require()
// at bundle time, so the bare string would fail the whole bundle even though
// the starter only uses the Rive producer. metro.config.js maps expo-gl here
// when it is not installed. Using GLES3Producer then fails with this message
// instead of an undefined GLView.
const message =
  'GLES3Producer needs expo-gl, which this app does not install. Add expo-gl to apps/mobile to use three.js panels.';

module.exports = {
  get GLView() {
    throw new Error(message);
  },
};
