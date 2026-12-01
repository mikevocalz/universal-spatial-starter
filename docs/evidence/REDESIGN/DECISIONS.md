# Redesign decisions

Every choice made in this job, with its reason. Builders' change notes for each critique round also go here, never to the critic.

| # | Date | Decision | Reason |
|---|---|---|---|
| R1 | 2026-11-30 | Superseded by R5. Work started from `origin/main` at `fb159f2`, branch `feat/redesign-jury-gate`. | The prompt's findings are against `fb159f2`. |
| R2 | 2026-11-30 | Tests and the motion browser run are part of this job's gate (§4 proof 9). | The job prompt is newer than the program's "no tests until the end" rule and binds its own gate. |
| R3 | 2026-11-30 | No simulators or emulators in this job. Web captures only; every native line (VoiceOver, TalkBack, native recipes at 60 fps, simulator recordings) is NOT VERIFIED and listed for the owner's device pass. | Owner, 2026-11-30: "do not open any simultors". This supersedes the prompt's "simulator and emulator captures before merge". It is recorded as an owner instruction, not a waiver chosen by the builders. |
| R4 | 2026-11-30 | The finished build is opened locally in the owner's browser for review before any merge. | Owner, 2026-11-30: "when done open it locally so i can review". |
| R5 | 2026-11-30 | PRs #88 to #91 and the unpushed commits on `feat/atelier-native-spatial-navigation` land on `main` first, after typecheck, lint, build and a security review. The redesign then rebases onto that `main`, and the auditor's baseline on `fb159f2` stays as the before state. | Owner, 2026-11-30: "i need nothing left open". #91 brings real data wiring (Medusa variants, swatches that change the gallery) and bug fixes that the redesign keeps; its Index look is what the redesign replaces. |
