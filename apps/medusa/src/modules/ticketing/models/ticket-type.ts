import { model } from "@medusajs/framework/utils"

// What a buyer chooses for a session: general admission, VIP, a comp or a
// group ticket. Linked to a Medusa product variant
// (src/links/ticketing-type-variant.ts), as the recipe links
// TicketProductVariant to ProductVariant, so the price lives in Medusa's
// Pricing Module. The variant does not manage inventory: capacity is counted
// here, once, for the online and box-office channels alike.
export const TicketType = model
  .define("ticketing_ticket_type", {
    id: model.id({ prefix: "ttyp" }).primaryKey(),
    business_id: model.text(),
    session_id: model.text(),
    section_id: model.text(),
    product_variant_id: model.text().unique(),
    name: model.text(),
    kind: model.enum(["general_admission", "vip", "comp", "group"]),
    /** People one ticket admits: 1, or the group size. */
    admits: model.number().default(1),
    /** People this type may admit in the session, at most. */
    allotment: model.number(),
    /**
     * What a refund does: `restock` returns the places to sale, `no_restock`
     * keeps them out of sale (a sold-out night stays sold out), and
     * `non_refundable` refuses the refund.
     */
    refund_policy: model.enum(["restock", "no_restock", "non_refundable"]).default("restock"),
    /** Ticket types in the same session a holder may upgrade to, as { ids: [...] }. */
    upgrade_to: model.json().nullable(),
  })
  .indexes([{ on: ["session_id"] }, { on: ["business_id"] }])
