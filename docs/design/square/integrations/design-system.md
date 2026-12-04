# Integrations → Square: design system

No new components. Everything comes from `packages/ui`:

- Universal (web account page): `Card`, `Heading`, `Badge`, `Banner`, `KeyValueList`, `Timestamp`, `Checkbox`, `Button`, `LinkButton`, `LoadingSkeleton`, `ErrorMessage`, `ConfirmDestructive`, `View`/`Text` from `@acme/ui/tw`.
- Payload admin: `Section`, `Heading`, `Paragraph`, `List`, `ListItem`, `NativeDialog` from `@acme/ui/html/host`; `Button`, `Checkbox`, `TextField` from `@acme/ui/admin/form-controls`. The `.acme-admin` class gives the host tokens (`--acme-admin-border`, `--acme-admin-muted`) that map to Payload's theme variables, so the view follows the admin's light and dark modes without importing Payload components.

Tokens: text `text-text`, `text-text-muted`; badge tones `success`, `danger`, `neutral`, `info` (Badge's kit tones). No raw colours, no gradients, no neon: this is an Operate surface in the ATELIER direction (docs/DESIGN_SYSTEM.md), so emphasis comes from the status badge and type weight only.

State: Zustand. `useInstanceStore` holds the screen store; the shared `squareSettingsActions` mutate it. The previous web page used eight `useState` hooks; they are gone.

Shared logic moved out of `apps/web/app/(shell)/account/square/api.ts` into `packages/payload/src/admin/square/settings.ts` so the Payload view and the web page cannot drift. Its tests moved with it (`settings.test.ts`).
