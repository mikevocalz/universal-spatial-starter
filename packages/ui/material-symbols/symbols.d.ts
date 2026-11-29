// Material Symbols XML vector drawables. Metro turns each into an asset id that
// `@expo/ui/jetpack-compose` `Icon` reads as its `source`.
declare module '*.xml' {
  const asset: number;
  export default asset;
}
