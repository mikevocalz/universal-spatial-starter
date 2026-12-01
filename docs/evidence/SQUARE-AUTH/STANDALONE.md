# Standalone package verification (pending CI)

The standalone build uses canonical source under `packages/payload/src/auth/square`; it does not depend on Payload or Medusa at runtime. The release candidate is staged outside the monorepo, compiled to ESM and declarations, tested against registry (unpatched) Better Auth 1.7.29 / core 1.7.29 / better-call 1.4.6 and Zod 4.6.7, packed, and installed in a separate consumer. The client has no runtime server imports and the server export is not browser-resolvable. The workflow artifact is a local tarball, not an npm release.

Evidence required: successful `square-standalone` job and its consumer output on the exact PR head; successful isolated PostgreSQL CI including the concurrent-start regression. A public name, wider peer range, security review and release approval remain separate gates. No sandbox, production or native validation is implied.

The starter's opt-in Square host uses private operator-provisioned organization membership, not global staff roles. See HOST.md for migration, mounting, merchant settings, webhook and scheduler configuration. Host and Sandbox validation remain separate release gates.
