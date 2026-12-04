# Integrations → Square: copy

Sentence case, plain verbs, Square's own names for its permissions and ids. Strings live in `packages/payload/src/admin/square/settings.ts` (status, renewal, errors) and in the two screens.

| Element | Copy |
| --- | --- |
| Title | Square |
| Intro | Sandbox only. Connect a business you manage, not your personal login. Access tokens stay on the server. |
| Outcome: connected | Square authorization returned. Check the connection below. |
| Outcome: denied/failed | Authorization was not completed. Nothing changed. You can try again. |
| No business | No business to manage. Square is managed by a business owner or admin. Ask your business administrator to add you. |
| Status badge | Not connected · Connected · Expired · Revoked · Disconnected · Status unavailable · Reconnect required |
| Renewal: healthy | Renews automatically before it expires. |
| Renewal: late | Renewal is late. Renew now, or check the renewal job. |
| Renewal: expired | Expired. Renew now, or reconnect if renewal fails. |
| Renewal: reconnect | Square needs a new authorization. Reconnect. |
| Renewal: none | No token. Connect Square first. |
| Details missing | Square did not return the merchant details. Check the connection to try again. |
| Locations empty | Square returned no locations for this business. |
| Locations hint | Map each location to a stock location in Medusa Admin, under Square sync. |
| Permissions hint | Granted permissions stay granted when you reconnect. To remove one, disconnect and connect again. |
| Buttons | Connect Square · Reconnect with these permissions · Renew now · Check connection · Disconnect |
| Disconnect dialog | Disconnect {business}? Revoke the business grant with Square. Remove stored credentials and stop automatic renewal. Stop Square sync and POS sales for this business. Type DISCONNECT. [Disconnect Square] |
| 401 | Sign in to manage your Square connection. |
| 403 | You do not have permission to manage this business. |
| 404 | Square is not enabled on this host. |
| 429 | Too many requests. Wait a minute and try again. |
| Other | Square could not complete the request. Try again. |
| Settings valid | Square settings valid on this server. Values are never shown here. |
| Settings invalid | Square settings need attention. One or more Square settings on this server are missing or invalid. Ask whoever runs the server to check the Square setup. |

Changes from the old page: "Reconnect / change permissions" became "Reconnect with these permissions" (one action, one name). "Existing permissions remain granted on reconnect. Disconnect first to remove them." became the permissions hint above. The disconnect dialog gained the line about sync and POS, because that is what a merchant loses.

Localization: scope names and ids are not translated. "DISCONNECT" is the typed token and stays upper case.
