# Events & Ticketing: copy

Source of truth: `apps/medusa/src/admin/components/ticketing/ticketing-copy.ts`. Every string the page shows is there; this file lists them for review. Sentence case, plain verbs, no exclamation marks. Buttons name their action and keep it through the flow ("Hold tickets" then "Holding…"; "Refund 2 tickets" on the confirm). Errors say what happened and what to do. Money is printed by `formatMoney` from `packages/commerce/square-pos/copy.ts`, the same as the Point of Sale page.

Two strings come from the shared kit, not from this page: `AdminSchedule`'s own "Refresh", "Calendar date", "Loading appointments…" and "No appointments for this date." (see critique.md), and the `@acme/ui/admin/form` submit button's "Saving…".

## Refusals at the door (`REFUSAL`)

| Reason | Copy |
|---|---|
| `invalid` | Not a valid ticket. The code was edited, forged or is for another business. |
| `wrong_session` | This ticket is for another session. |
| `already_admitted` | Already admitted at {time}. (without a time: "Already admitted.") |
| `revoked` | This ticket was refunded or replaced. |
| `session_ended` | This session has ended. |

The verdict word above the reason is "Refused"; a yes reads "Admitted" with "Admits 1 person" / "Admits {n} people". A scan that never reached Medusa reads "This scan did not reach Medusa" with "Scan again. Nothing was recorded."

## Errors by code (`errorMessage`)

| Code | Copy |
|---|---|
| `business_not_assigned` | Ticketing shows a business's own events only. Ask the owner to set business_id on your Medusa user. |
| `sold_out` | Not enough places left for this selection. Lower the quantity or pick another ticket type. |
| `seat_taken` | A chosen seat was just held or sold. The seat map is reloaded; pick another seat. |
| `sales_closed` | Sales for this session are closed. |
| `hold_expired` | The hold ran out before the card was charged. Nothing was charged. Hold the tickets again. |
| `hold_lapsed_refunded` | The hold ran out during payment and the places sold. The payment was refunded. |
| `payment_declined` | Square declined the card. The places stay held until the timer runs out; try another card. |
| `payment_unverified` | Square has not completed the payment. No tickets were issued. |
| `square_not_connected` | No Square payment service is connected for this business. Connect Square in Integrations first. |
| `square_unavailable` | Square did not answer. Try again; the card will not be charged twice. |
| `refund_rejected` | Square refused the refund. The tickets still admit. |
| `not_refundable` | These tickets cannot be refunded under their ticket type's refund policy. |
| `ticket_used` | A ticket that was used to enter cannot be refunded or upgraded. |
| `ticket_inactive` | This ticket was refunded or replaced. |
| `upgrade_not_allowed` | This ticket type cannot be upgraded to that one. |
| `promoter_unknown` | That promoter is not one of this business's promoters. |
| `route_missing` | This Medusa build does not serve this route yet. (Lists show the `UNAVAILABLE` block instead.) |
| `network` | Medusa did not answer. Check the connection and try again. |
| `unauthorized` | Your admin session ended. Sign in again. |
| `forbidden` | Your account cannot do this. |
| `not_found` | Medusa could not find it for your business. It may have been removed. |
| `invalid_input` | Medusa did not accept these details. (followed by the server's message) |
| `not_allowed` | Medusa did not allow this. (followed by the server's message) |
| `unknown` | Something went wrong in Medusa. Try again. |

## Labels

| Set | Values |
|---|---|
| Sections | Events, Venues, Sales, Box office, Admissions, Attendees, Promoters, Reports |
| Event kind | Collection launch, Exhibition, Private showcase, VIP evening, Workshop |
| Event status | Draft, On sale, Closed |
| Session status | Scheduled, Cancelled |
| Ticket kind | General admission, VIP, Comp, Group |
| Refund policy | Refund, place back on sale · Refund, place stays off sale · No refunds |
| Section kind | General admission, Reserved seating |
| Add-on kind | Parking, Coat check, Merchandise, Food and drink |
| Channel | Online, Box office |
| Ticket status | Not admitted, Admitted, Revoked |
| Seat state | Available, Selected, Held, Sold |
| Hold status | Held, waiting for payment. · Paid. The tickets were issued with this sale. · Released. The places are back on sale. · Ran out. Nothing was charged. |
| Report group | Event, Venue, Staff, Location, Channel, Promoter |

## Strings by area

Placeholders in braces are filled at run time; `${…}` is the template in the source.

### `PAGE`

| Key | Copy |
|---|---|
| `title` | Events & Ticketing |
| `intro` | Plan showroom events, sell tickets at the box office and scan them at the door. Medusa counts every place; Square takes box-office cards. |
| `sectionsName` | Events & Ticketing sections |
| `sectionLabel` | Section |
| `retry` | Try again |
| `reload` | Reload |
| `loading` | Loading… |
| `save` | Save |
| `saving` | Saving… |
| `cancel` | Cancel |
| `previous` | Previous |
| `next` | Next |
| `range` | ${from}–${to} of ${count} |
| `none` | – |
| `offlineTitle` | You are offline |
| `offlineBody` | Changes are paused until the connection returns. What you see is the last answer from Medusa. |
| `noBusinessTitle` | Your account is not assigned to a business |
| `noBusinessBody` | Ticketing shows a business's own events only. Ask the owner to set business_id on your Medusa user. |

### `UNAVAILABLE`

| Key | Copy |
|---|---|
| `title` | ${what} is not available on this server yet |
| `body` | This Medusa build does not serve the route yet. Update the server, then reload this page. |
| `developer` | For your developer: ${route} answered 404. |

### `EVENT_KIND`

| Key | Copy |
|---|---|
| `collection_launch` | Collection launch |
| `exhibition` | Exhibition |
| `private_showcase` | Private showcase |
| `vip_evening` | VIP evening |
| `workshop` | Workshop |

### `REFUND_POLICY`

| Key | Copy |
|---|---|
| `restock` | Refund, place back on sale |
| `no_restock` | Refund, place stays off sale |
| `non_refundable` | No refunds |

### `ADD_ON_KIND`

| Key | Copy |
|---|---|
| `parking` | Parking |
| `coat_check` | Coat check |
| `merchandise` | Merchandise |
| `food_and_beverage` | Food and drink |

### `REPORT_GROUP`

| Key | Copy |
|---|---|
| `event` | Event |
| `venue` | Venue |
| `staff` | Staff |
| `location` | Location |
| `channel` | Channel |
| `promoter` | Promoter |

### `EVENTS`

| Key | Copy |
|---|---|
| `heading` | Events |
| `description` | Each event is a Medusa product with one variant per ticket type. Sessions are its dates. |
| `caption` | Events |
| `statusFilter` | Status |
| `allStatuses` | All statuses |
| `create` | Create event |
| `noVenue` | Add a venue first. Every event takes place in one. |
| `goToVenues` | Go to venues |
| `title` | Title |
| `kind` | Kind |
| `venue` | Venue |
| `status` | Status |
| `sessions` | Sessions |
| `actions` | Actions |
| `open` | Open |
| `openName` | Open ${title} |
| `emptyTitle` | No events yet |
| `emptyBody` | Create the first one for a venue. It starts as a draft, so nothing sells until you put it on sale. |
| `emptyFilteredTitle` | No events with this status |
| `unavailable` | The event list |
| `back` | Back to events |
| `edit` | Edit event |
| `createHeading` | Create event |
| `editHeading` | Edit event |
| `descriptionField` | Description |
| `descriptionHint` | Shown on the event's product page. |
| `titleRequired` | Give the event a title. |
| `venueRequired` | Pick a venue. |
| `created` | ${title} created. |
| `saved` | Event saved. |
| `product` | Medusa product |
| `detailUnavailable` | This event |

### `SESSIONS`

| Key | Copy |
|---|---|
| `heading` | Sessions |
| `scheduleTitle` | Sessions by day |
| `scheduleDescription` | Times in the venue's time zone, ${timeZone}. |
| `caption` | Sessions |
| `add` | Add session |
| `starts` | Starts |
| `ends` | Ends |
| `capacity` | Capacity |
| `salesClose` | Sales close |
| `salesCloseHint` | Leave empty to sell until the session starts. |
| `status` | Status |
| `edit` | Edit |
| `editName` | Edit session ${when} |
| `empty` | No sessions yet. Add one to start selling. |
| `addHeading` | Add session |
| `editHeading` | Edit session |
| `timesHint` | Typed in your browser's time zone. |
| `startsRequired` | Choose when the session starts. |
| `endsAfter` | The session must end after it starts. |
| `capacityWhole` | Capacity is a whole number above 0. |
| `capacityHint` | Cannot drop below what is sold and held. |
| `saved` | Session saved. |

### `TICKET_TYPES`

| Key | Copy |
|---|---|
| `heading` | Ticket types |
| `sessionLabel` | Session |
| `noSession` | Add a session first. Ticket types belong to a session. |
| `caption` | Ticket types |
| `add` | Add ticket type |
| `name` | Name |
| `kind` | Kind |
| `section` | Section |
| `price` | Price |
| `priceHint` | In ${currency}. A comp is 0. |
| `priceNoCurrency` | The store currency did not load, so prices cannot be typed. Reload the page. |
| `noPrice` | No price in the default region |
| `admits` | Admits |
| `admitsHint` | People per ticket. A group ticket admits more than one. |
| `allotment` | Allotment |
| `allotmentHint` | People this type can sell. Cannot drop below what is sold and held. |
| `refunds` | Refunds |
| `upgrades` | Upgrades to |
| `upgradesHint` | Ticket types in this session a holder can upgrade to. |
| `noUpgrades` | None |
| `noOtherTypes` | Add another ticket type to this session to offer upgrades. |
| `edit` | Edit |
| `editName` | Edit ${name} |
| `empty` | No ticket types for this session yet. |
| `addHeading` | Add ticket type |
| `editHeading` | Edit ${name} |
| `nameRequired` | Name the ticket type. |
| `sectionRequired` | Pick the section it sells. |
| `priceInvalid` | Type a price such as 45 or 45.50. |
| `wholeNumber` | Use a whole number above 0. |
| `saved` | Ticket type saved. |

### `ADD_ONS`

| Key | Copy |
|---|---|
| `heading` | Add-ons |
| `description` | Medusa products sold with the tickets: parking, coat check, merchandise, food and drink. Each keeps its own stock. |
| `caption` | Add-ons |
| `title` | Item |
| `kind` | Kind |
| `price` | Price |
| `remove` | Remove |
| `removeName` | Remove ${title} |
| `empty` | No add-ons for this event. |
| `variant` | Product variant id |
| `variantHint` | The variant id from the product's page, such as variant_01H… |
| `variantRequired` | Paste a variant id. |
| `add` | Add add-on |
| `added` | Add-on added. |
| `removed` | Add-on removed. |

### `VENUES`

| Key | Copy |
|---|---|
| `heading` | Venues |
| `description` | Where events take place. Sections are general admission (a capacity) or reserved (numbered seats). |
| `caption` | Venues |
| `create` | Add venue |
| `name` | Name |
| `address` | Address |
| `timeZone` | Time zone |
| `timeZoneHint` | An IANA name such as America/New_York. Session times show in it. |
| `stockLocation` | Stock location id |
| `stockLocationHint` | Optional. The Medusa stock location add-ons ship from. |
| `sections` | Sections |
| `sectionLine` |  |
| `edit` | Edit |
| `editName` | Edit ${name} |
| `emptyTitle` | No venues yet |
| `emptyBody` | Add the showroom's exhibition hall, with its sections, before creating events. |
| `unavailable` | The venue list |
| `createHeading` | Add venue |
| `editHeading` | Edit ${name} |
| `sectionsFixed` | Sections are fixed once tickets sell. Add a new venue to change them. |
| `sectionName` | Section name |
| `sectionKind` | Seating |
| `capacity` | Capacity |
| `rows` | Rows |
| `rowsHint` | Row names separated by commas, such as A, B, C. |
| `seatsPerRow` | Seats per row |
| `addSection` | Add section |
| `removeSection` | Remove section |
| `removeSectionName` | Remove section ${index} |
| `sectionHeading` | Section ${index} |
| `nameRequired` | Name the venue. |
| `timeZoneInvalid` | Use an IANA time zone such as Europe/London. |
| `sectionNameRequired` | Name the section. |
| `rowsRequired` | List at least one row. |
| `wholeNumber` | Use a whole number above 0. |
| `needSection` | Add at least one section. |
| `saved` | Venue saved. |

### `SALES`

| Key | Copy |
|---|---|
| `heading` | Sales |
| `description` | Confirmed sales from both channels, newest first. |
| `caption` | Ticket sales |
| `session` | Session |
| `allSessions` | All sessions |
| `channel` | Channel |
| `allChannels` | All channels |
| `staff` | Staff user id |
| `staffHint` | Sales one staff member took at the box office. |
| `promoter` | Promoter |
| `allPromoters` | All promoters |
| `apply` | Apply filters |
| `clear` | Clear filters |
| `soldAt` | Sold at |
| `tickets` | Tickets |
| `ticketsCount` | (tickets === people ? ${tickets} : ${tickets} (${people} people)) |
| `total` | Total |
| `order` | Order |
| `emptyTitle` | No confirmed sales yet |
| `emptyBody` | Sales appear here once a box-office card or an online checkout completes. |
| `emptyFilteredTitle` | No sales match these filters |
| `emptyFilteredBody` | Clear a filter to see more. |
| `unavailable` | The sales list |

### `BOX`

| Key | Copy |
|---|---|
| `heading` | Box office |
| `description` | Sell at the counter: hold the places, take the card, hand over the tickets. |
| `event` | Event |
| `pickEvent` | Choose an event |
| `session` | Session |
| `pickSession` | Choose a session |
| `noEvents` | No event is on sale. Put an event on sale in Events first. |
| `eventsUnavailable` | The event list |
| `refresh` | Refresh availability |
| `ticketsHeading` | Tickets |
| `left` | (tickets === 0 ? "Sold out" : ${tickets} left) |
| `soldOut` | Sold out |
| `decrease` | One fewer ${name} |
| `increase` | One more ${name} |
| `quantity` | ${name} quantity |
| `seatsChosen` | (labels ? Seats: ${labels} : "Pick seats on the map") |
| `availabilityUnavailable` | Live availability |
| `addOnsHeading` | Add-ons |
| `buyerHeading` | Buyer |
| `email` | Buyer email |
| `emailHint` | The tickets and receipt go here. |
| `promoter` | Promoter |
| `noPromoter` | No promoter |
| `hold` | Hold tickets |
| `holding` | Holding… |
| `nothingChosen` | Choose at least one ticket. |
| `emailInvalid` | Check the email address. |
| `heldHeading` | Held for this buyer |
| `heldUntil` | Held until ${time} |
| `timeLeft` | ${left} left |
| `announce5` | 5 minutes left on this hold. |
| `announce1` | 1 minute left on this hold. |
| `expiredTitle` | This hold ran out |
| `expiredBody` | Nothing was charged. Hold the tickets again. |
| `total` | Total |
| `ticketLine` | ${count} × ${name} |
| `seatLine` | Row ${row}, seat ${number} |
| `addOnLine` | ${count} × add-on |
| `release` | Release hold |
| `releasing` | Releasing… |
| `released` | Hold released. The places are back on sale. |
| `charge` | Charge ${amount} |
| `charging` | Charging… |
| `cardHeading` | Card |
| `cardHost` | Card details, entered in Square's form |
| `cardLoading` | Loading Square's card form… |
| `cardFailedTitle` | Square's card form did not load |
| `cardSetupLoading` | Checking card payments… |
| `cardNoLocation` | Card payments are not set up for this business. Map a Square location in Square sync first. |
| `cardNotEnabled` | Square's Web Payments are not enabled for the mapped location, so cards cannot be taken here. |
| `cardSetupFailed` | Card payment settings did not load. |
| `zeroTotal` | This sale costs nothing, but the checkout route still needs a Square card source. Use the POS register for comps. |
| `issuedHeading` | (count === 1 ? "1 ticket issued" : ${count} tickets issued) |
| `orderLine` | Medusa order ${orderId} |
| `paymentLine` | Square payment ${paymentId} |
| `ticket` | Ticket ${index} |
| `admits` | (count === 1 ? "Admits 1" : Admits ${count}) |
| `credential` | Ticket id |
| `qr` | QR code payload |
| `qrHint` | Encode this as the QR code. The ticket email carries the same code. |
| `copy` | Copy code |
| `copyName` | Copy the code of ticket ${index} |
| `copied` | Copied |
| `newSale` | New sale |
| `checkHold` | Check hold |
| `upgradeHeading` | Upgrade held |
| `upgradeBody` | Charge the difference to issue the new ticket. The old one stops admitting once this is paid. |

### `HOLD_STATUS`

| Key | Copy |
|---|---|
| `held` | Held, waiting for payment. |
| `confirmed` | Paid. The tickets were issued with this sale. |
| `released` | Released. The places are back on sale. |
| `expired` | Ran out. Nothing was charged. |

### `SEATS`

| Key | Copy |
|---|---|
| `heading` | Seats |
| `legend` | Seat states |
| `sectionName` | ${name} seats |
| `row` | Row ${row} |
| `seatName` | Row ${row}, seat ${number}, ${state.toLowerCase()} |
| `typeFor` | Ticket type for ${section} |
| `noType` | No ticket type sells this section in this session. |
| `unavailableTitle` | The seat map is not available on this server yet |
| `unavailableBody` | Reserved tickets cannot be chosen by seat here. General admission still sells. |
| `failed` | The seat map did not load. |

### `ADMISSIONS`

| Key | Copy |
|---|---|
| `heading` | Admissions |
| `description` | Scan tickets at the door. A 2D scanner types the code and presses Enter; you can also type it. |
| `session` | Session at the door |
| `anySession` | Any session (the code says which) |
| `field` | Scan or type the ticket code |
| `fieldHint` | Stays ready after every scan. |
| `admitted` | Admitted |
| `refused` | Refused |
| `admits` | (count === 1 ? "Admits 1 person" : Admits ${count} people) |
| `failedTitle` | This scan did not reach Medusa |
| `failedBody` | Scan again. Nothing was recorded. |
| `waiting` | Checking… |
| `queued` | ${count} more waiting |
| `ready` | Ready to scan |
| `recentHeading` | Recent scans |
| `recentEmpty` | Scans at this desk appear here. |
| `recentLine` | ${time} · ${verdict}${detail ?  · ${detail} : ""} |
| `codeTail` | code …${tail} |

### `REFUSAL`

| Key | Copy |
|---|---|
| `invalid` | Not a valid ticket. The code was edited, forged or is for another business. |
| `wrong_session` | This ticket is for another session. |
| `already_admitted` | Already admitted. |
| `revoked` | This ticket was refunded or replaced. |
| `session_ended` | This session has ended. |

### `ATTENDEES`

| Key | Copy |
|---|---|
| `heading` | Attendees |
| `description` | Everyone holding a ticket for a session. Refund or upgrade from here. |
| `caption` | Attendees |
| `session` | Session |
| `pickSession` | Choose a session to see its attendees. |
| `search` | Search |
| `searchHint` | Email, ticket id or order id. |
| `searchButton` | Search |
| `status` | Status |
| `allStatuses` | All |
| `email` | Email |
| `noEmail` | No email |
| `ticketType` | Ticket type |
| `seat` | Seat |
| `admits` | Admits |
| `statusCol` | Status |
| `admittedAt` | Admitted at |
| `channel` | Channel |
| `order` | Order |
| `actions` | Actions |
| `upgrade` | Upgrade |
| `upgradeName` | Upgrade the ticket of ${email} |
| `refund` | Refund |
| `refundName` | Refund the ticket of ${email} |
| `refundSelected` | (count === 1 ? "Refund 1 ticket" : Refund ${count} tickets) |
| `oneOrder` | Pick tickets from one order. A refund covers one sale. |
| `emptyTitle` | Nobody holds a ticket for this session yet |
| `emptyFilteredTitle` | No attendees match |
| `emptyFilteredBody` | Try another search or status. |
| `unavailable` | The attendee list |
| `refundQuestion` | (count === 1 ? "Refund 1 ticket?" : Refund ${count} tickets?) |
| `refundConsequence` | This cannot be undone. The tickets stop admitting; their places go back on sale if the ticket type allows it. |
| `reason` | Reason |
| `reasonHint` | Kept with the refund. Up to 192 characters. |
| `reasonRequired` | Say why the tickets are refunded. |
| `keep` | Keep tickets |
| `refunding` | Refunding… |
| `refunded` | Refunded ${amount} for ${count === 1 ? "1 ticket" : ${count} tickets}. |
| `upgradeHeading` | Upgrade ticket |
| `upgradeTo` | Upgrade to |
| `upgradeNone` | This ticket type has no upgrades in this session. |
| `upgradeHold` | Hold upgrade |
| `upgradeHolding` | Holding… |
| `upgradeCancel` | Cancel |
| `upgradeNotActive` | Only a ticket that has not been used can be upgraded. |

### `PROMOTERS`

| Key | Copy |
|---|---|
| `heading` | Promoters |
| `description` | Partners who send buyers with a tracking link. Sales they bring are credited to them. |
| `caption` | Promoters |
| `add` | Add promoter |
| `name` | Name |
| `email` | Contact email |
| `code` | Tracking code |
| `codeHint` | Goes on their links as promoter_code. Lowercase letters, numbers and hyphens, 3 to 40. |
| `commission` | Commission |
| `commissionField` | Commission (%) |
| `commissionHint` | Reported only. The starter never pays commission. Leave empty for none. |
| `added` | Added |
| `edit` | Edit |
| `editName` | Edit ${name} |
| `remove` | Remove |
| `removeName` | Remove ${name} |
| `removeQuestion` | Remove ${name}? |
| `removeConsequence` | Their past sales keep the credit. Links with their code stop working. |
| `confirmRemove` | Remove promoter |
| `keep` | Keep promoter |
| `emptyTitle` | No promoters yet |
| `emptyBody` | Add a promoter to give them a tracking code for their links. |
| `unavailable` | The promoter list |
| `addHeading` | Add promoter |
| `editHeading` | Edit ${name} |
| `nameRequired` | Name the promoter. |
| `codeInvalid` | Use 3 to 40 lowercase letters, numbers or hyphens. |
| `emailInvalid` | Check the email address. |
| `commissionInvalid` | Use a percentage from 0 to 100, such as 5 or 7.5. |
| `saved` | Promoter saved. |
| `removed` | ${name} removed. |
| `percent` | (bps === null ? "None" : ${(bps / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}%) |

### `REPORTS`

| Key | Copy |
|---|---|
| `heading` | Reports |
| `description` | Confirmed sales between two dates, grouped. Commission is reported, never paid. |
| `caption` | Ticket sales by ${group.toLowerCase()} |
| `groupBy` | Group by |
| `from` | From |
| `to` | To |
| `run` | Show report |
| `rangeInvalid` | The start date must be on or before the end date. |
| `group` | Group |
| `unnamed` | Not set |
| `sold` | Tickets sold |
| `refunded` | Refunded |
| `admitted` | Admitted |
| `people` | People |
| `gross` | Gross |
| `refundedAmount` | Refunded amount |
| `net` | Net |
| `commission` | Commission |
| `totals` | Totals |
| `totalsName` | Report totals |
| `emptyTitle` | No sales in these dates |
| `emptyBody` | Pick a wider range. |
| `unavailable` | Reports |
| `groupUnsupported` | This server cannot group by ${group.toLowerCase()} yet. |
| `currencyNote` | Amounts in ${currency}, the store's default currency. |
