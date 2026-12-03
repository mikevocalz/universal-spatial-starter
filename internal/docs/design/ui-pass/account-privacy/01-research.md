# /account/privacy: research notes

Fallback for `design:user-research` (not loaded). Assumptions, not findings.

1. Someone tapped "See what's collected" from the first-visit prompt and wants to know exactly what is sent before deciding. The two lists answer that; the switch is above them so the decision is one tap away.
2. Someone turned sharing on and wants it off. The switch and its status line ("Off. Nothing is sent from this device.") confirm it without a save step.
3. A build without an analytics key (local, preview): the switch is disabled and the status says nothing is sent whatever the choice. Honest, not hidden.

Assumption to check: people read the "Never collected" list as a promise. It is kept true to `packages/analytics` (copy module comment), so a code change there must change the list.
