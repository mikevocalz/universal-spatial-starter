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
  noWebGpuBody: 'This device cannot draw material previews. The model below shows the piece in its standard finish; choose your material and it is the one delivered.',
  addToBag: 'Add to bag',
  adding: 'Adding',
  added: (count: number) => (count === 1 ? 'Added to your bag.' : `${count} added to your bag.`),
  refused: (reason: string) => `Not added: ${reason}`,
  addFailed: 'The bag did not answer. Try again.',
  viewBag: 'View bag',
  viewInRoom: 'View in your room',
  backToProduct: 'Back to the product',
} as const;
