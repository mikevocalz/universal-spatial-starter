# M7 devices

M7 changes the Medusa worker, the Medusa Admin settings page and docs. No simulator, emulator or device was run (owner instruction: devices last, and no device work in this PR).

Deferred to the final device pass:

| Item | Where | Status |
| --- | --- | --- |
| `pnpm dev:stack` with a development build attached: the iOS simulator and an Android emulator load the storefront from Metro and reach Medusa on :9000 | `apps/mobile` | NOT VERIFIED |
| Medusa Admin → Settings → Payload → Nightly check renders on a narrow browser window and with a screen reader | `apps/medusa/src/admin/components/reconcile-report.tsx` | NOT VERIFIED |
