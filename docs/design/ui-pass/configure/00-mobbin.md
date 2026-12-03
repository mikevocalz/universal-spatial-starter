# Configure: Mobbin references

Routes: web `/products/[slug]/configure`, mobile `products/[slug]/configure` and `products/[slug]/ar`. W3 covers web. The 3D renderer (`ConfiguratorCanvas`, three.js) is untouched; only the frame and the controls around it changed.

Source sheet: `docs/design/mobbin/configurator.md` (Mobbin MCP, 2026-12-02). Its coverage note applies: Mobbin has no web 3D product configurator, so the web rows are 2D customisers, logged for the layout around the canvas. Links copied as written. Structure only.

## Adopted

| App | Platform | Link | Pattern | What W3 has |
|---|---|---|---|---|
| Canva | Web | https://mobbin.com/screens/0f49cf27-e604-46fa-890a-48d90c771bd8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Preview left, options right, one action at the foot of the options | `lg:flex-row`: `SceneFrame` in `lg:basis-7/12`, option `Section` `lg:flex-1`, Add to bag under a `border-t` |
| Contra | Web | https://mobbin.com/screens/f346dcc0-adee-48f7-95fb-e9ce7813cdda?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Preview updates as options change, in its own column | Choosing a value writes `chosen` to the instance store; `slots` re-texture the model |
| Venmo | iOS | https://mobbin.com/screens/b3c75363-f800-4fe7-a2a1-68ac961e5554?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | The chosen variant named in words under the preview, then one CTA | `copy.materialPicked(name)` in a polite live region, then the solid Add to bag |
| IKEA (creating a design flow) | iOS | https://mobbin.com/flows/7d6ba91e-8657-4b57-bb34-7086dce49430?tab=screens&utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | One labelled row per option axis, every axis on one view | One `SemanticSelect` per Medusa option, all on one screen. The price difference per choice is not built |
| IKEA (AR view) | iOS | https://mobbin.com/screens/1276d514-6351-4738-8f98-1c0009832942?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Finish switcher stays inside the AR view; name and size in the header | Native AR is W4; web keeps an outline "View in your room" only off web (`Platform.OS !== 'web'`) |
| Givingli | Web | https://mobbin.com/screens/b33e0752-c151-4eb6-8a09-12488bb08e42?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A part switcher under the canvas | Not built: options are listed by Medusa option, not by part |

## Refused

| App | Platform | Link | Pattern refused |
|---|---|---|---|
| Canva | Web | https://mobbin.com/screens/0f49cf27-e604-46fa-890a-48d90c771bd8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Get 20% off" code card between the options and the subtotal |
| ASOS | iOS | https://mobbin.com/screens/c1afcdc8-a121-47f9-a2e9-366d0b1b2caa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "SELLING FAST" pill; tab bar over the CTA |
| Once | iOS | https://mobbin.com/screens/fbdc8cf1-d9a4-4e5e-9267-d4e93ee1e93e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | One attribute per wizard page |

The Studio+ sections (lighting, design sheet) sit below the action, never between the options and Add to bag.
