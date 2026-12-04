# Integrations → Square: handoff

Two entry points render the same model and actions (`packages/payload/src/admin/square/settings.ts`, exported as `@acme/payload/square/settings`):

- Web account page `/account/square` (`apps/web/app/(shell)/account/square/SquareSettings.tsx`), universal kit (`@acme/ui`, `@acme/ui/tw`).
- Payload admin view `/admin/integrations/square` (`packages/payload/src/admin/square/SquareIntegrationView.tsx`), DOM host kit (`@acme/ui/html/host`, `@acme/ui/admin/form-controls`), no `@payloadcms/ui`.

State is one Zustand store per screen (`useInstanceStore(initialSquareSettings)`); `squareSettingsActions(store, api, memory)` are the only writers.

## Layout

Single column, max width `max-w-3xl`, gap 5 (web) / `acme-admin` section rhythm (Payload). Order:

1. Title "Square" and one line: Sandbox only, tokens stay on the server.
2. Outcome banner after the Square redirect (`?square=connected|denied|failed`).
3. Business picker, only when the user manages more than one business.
4. Connection: status badge, key/value list (business, merchant ID, country, currency, token renewal, token expires, last renewed), Check connection, Renew now.
5. Locations: Square's locations with id, status, currency; a line pointing to Medusa Admin → Square sync for stock-location mapping.
6. Permissions: one checkbox per allowed scope, granted ones checked and locked; Connect / Reconnect with these permissions; Disconnect.
7. Typed confirmation dialog for Disconnect (`ConfirmDestructive`, type DISCONNECT).

## Components

| Need | Web (`@acme/ui`) | Payload admin (DOM host) |
| --- | --- | --- |
| Section | `Card surface="page"` | `Section className="acme-admin"` + `Heading level={2}` |
| Status | `Badge tone` | `Paragraph` with status text (no colour-only signal) |
| Facts | `KeyValueList` | `List`/`ListItem` of label and value |
| Time | `Timestamp format="both"` | `Intl.DateTimeFormat` text |
| Scopes | `Checkbox` | `Checkbox` from `@acme/ui/admin/form-controls` |
| Actions | `Button` | `Button` from `@acme/ui/admin/form-controls` |
| Messages | `Banner`, `ErrorMessage` | `Paragraph role="alert"` / `role="status"` |
| Disconnect | `ConfirmDestructive` | `NativeDialog` with typed confirmation |

## States

| State | Trigger | Shown |
| --- | --- | --- |
| Loading businesses | first render | skeleton cards, labelled "Checking business permissions" |
| Square off on host | 404 from `organizations` | "Square is not enabled on this host." |
| Signed out | 401 | "Sign in to manage your Square connection." |
| No permission | 403, or zero organizations | "No business to manage" banner with who to ask |
| Rate limited | 429 | "Too many requests. Wait a minute and try again." |
| Not connected | status `not_connected` / `disconnected` | badge "Not connected", Connect Square |
| Connected | `valid` | merchant facts, locations, renewal "Renews automatically" |
| Renewal late | valid, under a day left | renewal row says renewal is late; Renew now |
| Expired / revoked / reconnect | status values | danger badge; Renew now or Reconnect |
| Details unavailable | merchant or locations call failed | one line, Check connection |
| Busy | any action in flight | every action disabled |
| Disconnect failed | non-2xx | dialog stays open with the error |
| Health, webhooks, config | endpoint pending | not rendered until the endpoint ships |

## Interaction and focus

- Connect navigates to Square's Sandbox consent page only after `squareAuthorizationDestination` accepts the URL.
- Renew now and Check connection reload the snapshot; the result is announced through the status badge (live region on the web Banner).
- Disconnect opens the dialog; focus moves into it and returns to the Disconnect button on close.
- Tab order follows the visual order. All controls are native buttons/checkboxes with visible focus.

## Responsive

Phone: one column, buttons wrap. Tablet and up: key/value list goes to two columns above 600 px pane width (KeyValueList's own rule).
