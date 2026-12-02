# Showroom: Mobbin references

Routes: web `/showroom`, mobile `showroom`. The screen lists the rooms published in Payload (`fetchShowroom`), each opening a room tour; it is not a store locator.

Source sheet: `docs/design/mobbin/showroom.md`. Two limits stated plainly: the sheet is iOS only (the web `/showroom` route was not on the spec's list of screens still to pull), and its references are physical store locators and store detail pages. No reference in the repo or the spec shows a list of virtual room tours. The rows below are used for list structure only. Links copied as written.

## Adopted

| App | Platform | Link | Pattern | What W3 has |
|---|---|---|---|---|
| IKEA | iOS | https://mobbin.com/screens/fb4cdbbe-d874-4b10-a094-e5ac842f4fb2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | One card per location with the key facts on the card | `RoomCard`: photo, title, summary, piece count and "Open room tour" on each card; the whole card is one link |
| ZARA | iOS | https://mobbin.com/screens/eca0a061-3cce-4219-8bb6-fec0e4f6c8aa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | What is on the floor shown as its own part of the page | Piece count on the card here; the pieces themselves on the room page (`../showroom-room/`) |
| Glovo | iOS | https://mobbin.com/screens/3db92002-87f5-4126-8d44-f3f25bf50c8e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Plain order of facts when there is no image | A room without a hero photo shows an empty `Card` at the same `aspect-[3/2]`, then the same text order |

## Refused

| App | Platform | Link | Pattern refused |
|---|---|---|---|
| Rakuten | iOS | https://mobbin.com/screens/78c81f16-c409-4a4c-a643-e71171a99853?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A promotion above the basic facts |
| Rakuten | iOS | https://mobbin.com/screens/86471395-2844-40ff-b14e-efcc1f4823c4?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Offers on every row; a floating account-setup nag |

## Not applicable from the sheet

DoorDash (map, hours, phone) and Subway (call and directions chips, one bottom CTA) describe a physical store. ATELIER's showroom rooms have no address or hours in the Payload model, so those rows are not used on the list screen.
