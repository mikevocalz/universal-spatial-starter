import { registerImmersiveScene } from '@expo-pico/core';

import { OrbitImmersiveRoot } from './OrbitImmersiveRoot';

// Imported by index.js at module scope; see the comment there for why the
// immersive root cannot be registered any later. Android only: iOS and web
// load register-immersive-scene.ts, which registers nothing.
registerImmersiveScene(OrbitImmersiveRoot);
