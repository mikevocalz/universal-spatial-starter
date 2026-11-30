// @acme/spatial/ar: AR placement and floor measuring on Viro. Phones only;
// nothing on web imports this entry.
export { ARStage, arSupported, cameraGranted, requestCamera, requestPhotoSave, type ARStageHandle } from './ARStage';
export { ProductARScene, type ARSurface } from './ProductARScene';
export { MeasureRoomScene } from './MeasureRoomScene';
export { createProductARStore, type ProductARState, type ProductARStore } from './product-ar-store';
export { createMeasureStore, type MeasureSide, type MeasureState, type MeasureStore } from './measure-store';
export { floorDistance, trackingPhase, type TrackingPhase } from './tracking';
