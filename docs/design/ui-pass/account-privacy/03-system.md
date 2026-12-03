# /account/privacy: design-system notes

| Before | After | Why |
|---|---|---|
| Consent panel square (`border border-border bg-surface-raised p-4`) | `rounded-media` | card radius role (decision 2) |

No `useState`: the consent value comes from `useAnalyticsConsent` (the analytics store). No hex, px or arbitrary radius. The bullet dash is a `text-muted` glyph marked `aria-hidden`; the kit has no list-marker component, so the plain `role="list"` stays.
