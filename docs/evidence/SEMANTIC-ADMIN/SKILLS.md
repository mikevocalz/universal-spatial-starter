# Semantic admin remediation — first pass

- Reviewed repository AGENTS.md and vendored Impeccable, Callstack performance and testing guidance. Read the Payload skill at the public matching v4.0.0-beta.12 tag; the installed node_modules copy is not available in the editing environment.
- Preserve Payload's existing server data and permissions, form hooks, field labels/error state and Medusa ownership. No schema or API changes.
- The host entry is a narrow platform extension of packages/ui/html for RSC/Vite, not a new design system. Reuses the existing DOM select and button and semantic token names. The full RNW admin component bundle is not introduced into the native-free host before build evidence. Native/Next consumers retain their existing entry.
- Guard initially covers Payload admin TSX and Menu.web.tsx. Expand after auditing other packages; no blanket eslint suppression.
- Required verification: pnpm --filter @acme/ui typecheck/lint/test; pnpm --filter @acme/payload typecheck/lint/test; pnpm --filter admin-vite build and browser checks (dark/light, keyboard, focus, legacy option mapping, role restrictions and real values). Check RSC serialization and stylesheet placement; inspect bundle for native and graphics imports. No tests or deployment were run from the connector.
- Remaining: use the full shared styled Select and DataTable where the admin host can safely resolve their dependencies; consolidate the calendar branches; port editor/media code; expand semantic guard repository-wide. No merge until runtime checks.

## CI remediation (Dec 1)
Previous CI runs 46576318538 and 46576501453 failed on TS2430 (required label in the DOM option contract) and TS2882 (CSS side-effect import declarations). The option contract now permits omitted labels and renders the value fallback. The UI package declares CSS modules. This branch includes main at 945f92b4ec41863614fdfc71c7f35bb1ccbaaaf6, preserving PR #100's bundle-budget fixes and select exports. New CI evidence is still required.
