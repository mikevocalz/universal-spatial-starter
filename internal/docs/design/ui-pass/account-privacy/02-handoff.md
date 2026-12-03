# /account/privacy: handoff

Screen: `PrivacyScreen` (`packages/app/screens/account/PrivacyScreen.tsx`), `ConsentSwitch` lazy-loaded. Skill: `design:design-handoff`, loaded.

## Layout

`StorefrontPage`, `max-w-content-measure`, `px-4` → `md:px-10`, `gap-8`. Same column at 320, 375, 768, 1024, 1440 and both fold postures.

## Components

| Part | Kit / html | Notes |
|---|---|---|
| Title | `H1` (web) | native shows it in the header |
| Intro | `P` | `text-muted` |
| Consent panel | raised `View`, `rounded-media`, `border-border`, `REPLAY_BLOCK` | holds the `Switch` and the status line |
| Switch | kit `Switch` (`label`, `value`, `disabled`, `onChange`) | lazy, `min-h-11` fallback so nothing shifts |
| Status | `Text role="status"` | the state in words |
| Lists | `Section` + `H2` + `role="list"` | "What's collected…", "Never collected" |
| Replay | `Section` + `H2` + `P` | |

## States and CTA

| State | Shows | Solid (CTA) |
|---|---|---|
| Starting | switch disabled, "Checking your choice" | none |
| Off | switch off, "Off. Nothing is sent from this device." | none |
| On | switch on, "On. Usage data from this device is sent to PostHog." | none |
| Unconfigured / error | switch disabled, "Analytics is not set up in this build…" | none |
| Offline | the stored choice still applies; the status reads as off or on | none |

The screen has no button: the switch is the control, and accept and decline carry equal weight (consent.md filter). Signed in and signed out are the same screen; consent is per device.
