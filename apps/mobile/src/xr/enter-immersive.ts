/**
 * iOS and web have no immersive activity: always resolves false, so the
 * caller opens Orbit Lab inline. The PICO version is enter-immersive.android.ts;
 * register-immersive-scene.ts explains why @expo-pico/core stays off iOS.
 */
export async function enterImmersive(): Promise<boolean> {
  return false;
}
