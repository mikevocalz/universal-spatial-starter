import { AppRegistry } from 'react-native';
import { ViroQuestEntryPoint } from '@reactvision/react-viro/dist/components/ViroQuestEntryPoint';
import { registerImmersiveScene } from '@expo-pico/core';

import { OrbitImmersiveRoot } from './OrbitImmersiveRoot';

// Imported by index.js at module scope; see the comment there for why the
// immersive root cannot be registered any later. Android only: iOS and web
// load register-immersive-scene.ts, which registers nothing.
// Mirror Viro's package entry registration before the PICO-specific override.
AppRegistry.registerComponent('VRQuestScene', () => ViroQuestEntryPoint);
registerImmersiveScene(OrbitImmersiveRoot);
