# Navigation delta: sources and limitations

## Read and applied

| Source / skill | Evidence | Decision |
| --- | --- | --- |
| `AGENTS.md`, navigation ADRs 0003/0004, PR0 decisions, W2 device checklist; `docs/spec/prompts/{ROSTER,SKILLS,SUBAGENTS}.md` | automated: inspected existing source and evidence | Keep one router and reuse both native hosts rather than building a duplicate navigation stack. |
| Vendored Expo Router and foldable layout guidance; installed Expo Router / Expo UI / react-native-screens definitions | automated: inspected locally | Keep triggers stable; use capability, not window width, on native; preserve the shipped app rail until system Duo proof. |
| Payload's installed skill and existing PageSections/content APIs | automated: inspected and used by the Home lane | Public published story and featured catalog references; no invented purchasable items. |
| Web Designer Pro pack | automated: project audit and local copy located, not reinstalled or copied into git | Reuse the approved tokens and typography. |
| Mobbin | automated: eight scoped searches returned 39 candidates, including duplicates and off-topic results; historic project evidence is in [docs/design/mobbin](../../design/mobbin) | Primary Home and Bag keep the historic reviewed direction. Forty fresh opens and three verified shipped examples per screen were not obtained; do not claim those quotas. |
| [Design Within Reach upholstery guide](https://www.dwr.com/guide-to-sofas-and-sectionals.html?lang=en_US) and [delivery](https://www.dwr.com/customerservice-shipping-delivery.html?lang=en_US) | automated: public primary sources opened | Keep product specs variant-specific and leave promised delivery to checkout data. |
| [IKEA Kreativ](https://www.ikea.com/us/en/customer-service/knowledge/articles/e308d20e-895e-47ce-9aba-2f30c0d98a75.html) and [Shapr3D adaptive UI](https://support.shapr3d.com/hc/en-us/articles/7873882619548-Adaptive-user-interface) | automated: public primary sources opened | Separate shared room editing from hardware-dependent scanning; avoid empty contextual controls. |
| [Android adaptive guidelines](https://developer.android.com/develop/adaptive-apps/guides/get-started-with-adaptive-apps?hl=en) | automated: public primary source opened | Preserve route and state across posture; its generic width breakpoints do not override ATELIER's right-rail policy. |

## Gates still open

**NOT VERIFIED:** a full role-by-role signoff, all named designer/agency references, the complete Mobbin quota, end-to-end release builds, hardware, screen readers, dynamic type, measured performance, all contextual toolbars, and the final interactive acceptance matrix. Toolkit aliases, reference names and device inventory are not proof they were used. No merges, releases or paid tooling were used.

## Independent review

The read-only adversarial pass found three source-level regressions. All three were addressed before opening the code draft:

1. Selecting a rail destination from a pushed screen could append a second tabs navigator. The shell now targets the original tab navigator and closes the overlay. Focused tests assert the targeted actions and no reset of the selected tab.
2. Menu could displace visible Back on pushed Account, Inbox and Showroom roots. The pushed roots now supply Back and keep Menu at the primary surface.
3. The web index ignored the private labs override. It now uses the same labs flag as the shell, while regular production redirects to Home.

Source review fixes are not a substitute for VoiceOver or rendered Back and rotation checks.
