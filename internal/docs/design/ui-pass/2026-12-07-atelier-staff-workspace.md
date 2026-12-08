# Atelier staff workspace finish pass

## Direction

The staff homepage should get an authorized staff member into their work, not repeat the storefront. Keep Atelier's walnut and linen, Archivo typography, and the existing Form lounge chair photograph. Use Home for material and typography continuity, Shop for clear single-column queue rhythm, and Search for plain recovery and empty states. Do not add a second Orders view, replace the Payload shell, or add fake dashboard metrics.

## What changed

- **Studio workspace:** payment-authorized staff go directly to the existing unified Orders route from the primary action. Catalog, showrooms, and consultations remain separate destinations with the same role rules. Catalog-only staff retain the catalog shortcut. The staff shell retains its existing Orders link.
- **Orders:** one newest-first list. A labeled desktop grid and a responsive two-line row align identity, dates, payment, and totals. The layout follows available panel width, not the whole browser. The shared directional icon follows open/closed state. Keyboard pagination takes focus to the Orders heading. Refresh returns to the latest first page.
- **States:** loading, empty, error, unavailable Medusa, and unconfigured Medusa have distinct messages. Saved demo rows stay visible if Medusa cannot load. Approved demo and captured Medusa payments both read Paid. Test card stays in the expanded demo detail. No change to payment or permission logic.
- **Design pass:** Web Designer Pro's app/critique guidance drove the primary action and scan-friendly order columns. The Impeccable refinement used the existing tokens and checked responsive geometry, focus and states. The design anti-slop pass removed a duplicate catalog action and avoided decorative stats or extra status pills. The copy pass used specific payment language and a direct recovery action. Live Mobbin results were unavailable under the connected plan; use the approved Atelier screens rather than claim new references.

## Verification

Mounted the actual WorkspaceHome and StaffOrdersView with their shared semantic UI kit, checked-in styles, fonts and chair photograph. The fixture supplied role attributes and HTTP order responses; no production sign-in or transaction.

- Chromium at 320, 390, 768, and 1366 CSS px: role-aware entry, no horizontal overflow, one list, mixed Paid orders, keyboard disclosure and focus, next/previous, successful refresh, and loading/empty/error/partial behavior. Verified that a catalog-only visitor does not get the Orders shortcut.
- Inspected before and after views with fixture orders, including an expanded test-card row and the Medusa-unavailable notice at phone width. Ran the Impeccable source detector on the workspace, Orders view, and styles.
- Browser fixture checks complement hosted CI; they do not prove live provider access, uploads, or an actual production deployment.
