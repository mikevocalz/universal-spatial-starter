// PNG imports in the motif manifest. Next.js declares its own `*.png` module
// for apps/web; this one serves the package's own typecheck and Metro (number).
declare module '*.png' {
  const asset: import('../images/types').ImageAsset['src'];
  export default asset;
}
