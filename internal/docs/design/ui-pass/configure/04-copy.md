# Configure: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

- **Copy deck** `packages/app/copy/configurator.ts` (`configuratorCopy`), `packages/app/copy/lighting.ts` (`lightingCopy`), `packages/app/copy/exports.ts` (design-sheet states).
- **Payload / Medusa** (catalog data): product title, option titles, material names, premium flags, prices; Medusa refusal messages.
- No Payload page strings on this screen.

## Strings on screen

| Element | Key | Text |
|---|---|---|
| Document title | `title` / `heading(title)` | Configure / Configure the Arc Modular Sofa |
| Back | `backToProduct` | Back to the product |
| H1 | `heading(title)` | Configure the Arc Modular Sofa |
| Intro | `intro` | Choose a material and turn the piece to see it from every side. Drag to turn it. |
| Canvas label | `canvasLabel(title, material)` | 3D model of the Arc Modular Sofa in Ivory bouclé |
| Loading | `modelLoading` | Loading the 3D model |
| Failed / no WebGPU | `modelFailedBody` / `noWebGpuBody` | This device shows the model without material changes. Material previews run on the web and on phones with WebGPU. / Material previews run in the browser. Here the model shows in its standard finish; the material you choose is the one delivered, and “View in your room” places it at full size. |
| Options heading | `materialHeading` | Material |
| Premium suffix | `premiumFinish` | Studio+ finish |
| Picked | `materialPicked(m)` / `noSwatch` | Ivory bouclé selected / No tile for this material yet: the model shows its own finish. |
| One finish | `noMaterialsBody` | This piece comes in one finish. |
| Premium note | `premiumPreview` | Preview it here and buy the piece in it. Saving this finish to a room needs Studio+. |
| Action | `addToBag` / `adding` | Add to bag / Adding |
| Result | `added(1)` / `viewBag` / `refused(reason)` / `unavailable` | Added to your bag. / View bag / Not added: <reason> / This material cannot be ordered right now. |
| Native only | `viewInRoom` | View in your room |
| No model | `noModelHeading` / `noModelBody` | No 3D model yet / This piece can be ordered in every material listed on its page. Its 3D model is still being prepared. |
| Lighting | `lightingCopy.heading` / `intro` / `locked` / `checking` | Lighting / See it in warm lamplight or cool daylight, at any hour from sunrise to dusk. / Light it by time of day with Studio+ / Checking your membership |
| Design sheet | `exportHeading` / `exportIntro` | Design sheet / A sheet with the photograph, the finish you chose and the measurements, ready to print or send. |

## Changed in W3

No string changed. Strings that were already keys are now rendered by kit buttons.

## Voice check

Passes: sentence case, no exclamation marks, no banned words; the no-WebGPU line says what the shopper still gets.

Findings:
- `adding` is "Adding" here and "Adding to your bag" on the product page (`productCopy.adding`); `added(1)` ends with a full stop, `productCopy.added` does not. Same action, two wordings.
- `noSwatch` uses a colon reveal ("yet: the model shows"); two sentences read better.
- `modelFailedHeading` ("The 3D model did not load here") is defined but not rendered.
- `noWebGpuBody` says "Material previews run in the browser" to a shopper who is in a browser without WebGPU; "in browsers with WebGPU" is accurate.
