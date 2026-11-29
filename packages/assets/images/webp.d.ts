// Image imports in the manifests. Next.js declares its own `*.webp` module for
// apps/web; this one serves the packages' own typecheck and Metro (number).
declare module '*.webp' {
  const asset: import('./types').ImageAsset['src'];
  export default asset;
}
