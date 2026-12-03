# Bag: research

Method: no live interviews in this pass. Scenarios and assumptions follow Erika Hall's "Just Enough Research" framing and NN/g's guidance on shopping carts; Baymard's cart and checkout research (https://baymard.com/research/checkout-usability) as reading. The design:user-research skill was loaded for the structure. Every assumption below is unvalidated with real shoppers: NOT VERIFIED.

## Who is in the bag

A buyer holding one to three pieces between $1,490 and $3,495 (the lead catalog: Arc Modular Sofa $3,495, Form Lounge Chair $1,895). The bag is a pause before a large purchase, often across visits and devices.

## Scenarios

1. Comparing two materials: the buyer added the sofa in Ivory boucle and wants to confirm that is the one in the bag. Needs: the material written on the line, a real packshot.
2. Checking the total before talking to a partner: needs the pieces total in large figures and an honest note that delivery and tax come later.
3. Changing quantity of side tables: needs a stepper that answers with Medusa's new line total, and a clear sentence if the change fails.
4. Returning on another device after signing in: needs the bag to follow the account (the guest cart merges in `account/bag-sign-in.ts`).

## Assumptions

- Buyers of $3,000 pieces abandon on surprise costs (Baymard lists extra costs as the top abandonment reason). So delivery and tax are named, not hidden or shown as $0.
- One action per view lowers hesitation: only "Continue to checkout" is solid.
- A remove action is not destructive enough for a confirmation dialog: one tap, the cart Medusa answers with replaces the list.

## Open questions

- Per-line delivery windows (Crate & Barrel) need lead-time data per variant; the cart has none.

## What would change the design

If buyers ask for a delivery date before checkout, the per-line arrival window (Crate & Barrel) moves up from open question to build.
