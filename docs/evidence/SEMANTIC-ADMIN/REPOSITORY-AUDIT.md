# Semantic UI repository audit

The source AST scanner covers tracked JS/TS/JSX/TSX under apps and packages, not dependencies, generated code or vendor assets. It reports the complete remaining inventory. CI uses the exact base commit and rejects added raw intrinsic tags by file/tag. Run `pnpm verify:semantic-ui --strict` to require zero remaining violations. The staged baseline gate is deliberately not represented as zero debt.

Exact HTML platform boundary: packages/ui/html/dom.web.tsx and host.web.tsx. Framework-owned document roots have only a small document-element allowance. Other browser platform primitives are reported until reviewed/migrated. Motion library elements (e.g. Motion.div) are components, not intrinsic JSX. The Medusa custom widgets retain vendor controls where required for the incumbent dashboard context but now route raw JSX through our host primitives. A complete replacement of vendor presentation is a separate integration gate. No deployment.
