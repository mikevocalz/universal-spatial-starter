# Returns and exchanges: research

Method: scenarios after Erika Hall's "Just Enough Research"; NN/g and Baymard returns-policy findings read. Unvalidated with shoppers: NOT VERIFIED.

## Scenarios

1. A lamp arrived damaged: the buyer opens Returns, picks the lamp, chooses "Arrived damaged", requests the return, and expects a label by email.
2. An ottoman that does not suit the room: same path, reason "Does not fit the room", or no reason at all.
3. A buyer changes their mind halfway: "Keep the piece" closes the panel without sending anything.
4. A buyer wants a different material: exchanges go through customer care (`exchangeNote`), and the exchange then shows on the order.

## Assumptions

- Only pieces that have left the warehouse and are not already on their way back can be returned (`returnable`: fulfilled minus requested minus received).
- A reason helps staff but must not block the buyer; it is optional (H&M "Skip").
- Reasons are Medusa data an admin keeps (`GET /store/return-reasons`), so the list can change without a release.
- One return request at a time: other lines' buttons are disabled while one is sending.

## Evidence

Order 5 (delivered: Halo Floor Lamp, Loom Ottoman) in the lane's Medusa copy is returnable; four reasons exist there (Arrived damaged, Not as described, Does not fit the room, Changed my mind), created through the admin API for this lane only.

## Open questions

Return reasons have no seed in `apps/medusa/src/scripts`; a fresh store shows no reason picker until staff add reasons.
