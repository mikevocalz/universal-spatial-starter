# Skill ledger: Square native and device payment adapters

Format: skill · applied to · artifact. Every skill below was loaded through the Skill tool in this lane.

- native-module-helper · module surface: async calls, promise results, no bridge chatter · `apps/mobile/modules/square-mobile-payments`
- expo:expo-module · module layout, `expo-module.config.json`, `ExpoAppDelegateSubscriber`, Android `Package` with `ApplicationLifecycleListener` · same
- swift · one type per file, extensions in `Type+operation.swift`, main-queue ownership, no `DispatchQueue.sync` · `ios/*.swift`
- kotlin · sealed-result handling with `when`, extensions in their own files, main-thread ownership · `android/src/main/java/dev/spatialstarter/squaremobilepayments/*.kt`
- building-native-ui · kept UI to Square's own SDK screens (payment sheet, reader settings); no app screens in this lane · module
- react-native-best-practices · platform split through package `exports` conditions, nothing native loaded in Node tests · `packages/square-pos`
- square-terminal, square-terminal-checkouts, square-terminal-devices · Terminal checkout re-read, cancel reasons, Interac refunds, test device ids · `apps/medusa/src/modules/square-sync/pos.ts`, Sandbox tests
- square-devices, square-devices-codes · pairing code creation and listing without exposing codes · `apps/medusa/src/api/admin/square-pos/devices/codes/route.ts`
- square-payments-take · GetPayment verification rules relied on by the facade's `paid` mapping · `packages/square-pos/src/take-payment.ts`
- square-cli · idempotency-key discipline (one per logical attempt, reused only on retry) · device codes, Terminal refunds, facade `idempotencyKey`
- no-ai-slop · docs, comments, PR body · `docs/SQUARE-IN-PERSON-PAYMENTS.md`, this folder
- design:ux-copy · staff-facing reason copy (what happened, what to do) · `packages/square-pos/src/reasons.ts`, plugin usage strings
- verification-before-completion · every result in EVIDENCE.md comes from a command run in this lane, with its label · `EVIDENCE.md`
