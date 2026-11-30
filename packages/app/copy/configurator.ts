/**
 * Configurator copy: the words around a product's 3D model while the
 * customer picks its material. Product names and material names come from
 * Payload; these strings describe the screen.
 */
export const configuratorCopy = {
  title: 'Configure',
  heading: (title: string) => `Configure the ${title}`,
  intro: 'Choose a material and turn the piece to see it from every side. Drag to turn it.',
  canvasLabel: (title: string, material: string) => `3D model of the ${title} in ${material}`,
  materialHeading: 'Material',
  materialPicked: (material: string) => `${material} selected`,
  noSwatch: 'No tile for this material yet: the model shows its own finish.',
  noModelHeading: 'No 3D model yet',
  noModelBody: 'This piece can be ordered in every material listed on its page. Its 3D model is still being prepared.',
  noMaterialsBody: 'This piece comes in one finish.',
  modelLoading: 'Loading the 3D model',
  modelFailedHeading: 'The 3D model did not load here',
  modelFailedBody: 'This device shows the model without material changes. Material previews run on the web and on phones with WebGPU.',
  noWebGpuBody: 'Material previews run in the browser. Here the model shows in its standard finish; the material you choose is the one delivered, and “View in your room” places it at full size.',
  addToBag: 'Add to bag',
  adding: 'Adding',
  added: (count: number) => (count === 1 ? 'Added to your bag.' : `${count} added to your bag.`),
  refused: (reason: string) => `Not added: ${reason}`,
  unavailable: 'This material cannot be ordered right now.',
  viewBag: 'View bag',
  viewInRoom: 'View in your room',
  backToProduct: 'Back to the product',

  // W9 Studio+: premium finishes and design exports (lighting is copy/lighting.ts, download states copy/exports.ts).
  premiumFinish: 'Studio+ finish',
  premiumPreview: 'Preview it here and buy the piece in it. Saving this finish to a room needs Studio+.',
  exportHeading: 'Design sheet',
  exportIntro: 'A sheet with the photograph, the finish you chose and the measurements, ready to print or send.',
} as const;
