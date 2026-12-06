import { model } from "@medusajs/framework/utils"

// Square POS <-> Medusa synchronization ledger (docs/evidence/MEDUSA-COMPLETE-SQUARE-POS-SYNC).
// Every row belongs to one merchant binding, so a disconnected binding's
// mappings, events and queued writes can never reach a later one. Square
// versions are int64 and are stored as decimal text, compared as numeric in SQL.
// The sync engine (../engine.ts) writes these tables with SQL so that each
// idempotency rule is one unique index and one ON CONFLICT clause.

/** One Square merchant (Sandbox) authorized for one organization, as Payload's Square host recorded it. */
export const SquareBinding = model
  .define("square_binding", {
    id: model.id({ prefix: "sqbind" }).primaryKey(),
    organization_id: model.text(),
    merchant_id: model.text(),
    environment: model.enum(["sandbox", "production"]),
    state: model.enum(["active", "disconnected"]),
    connected_at: model.dateTime(),
    disconnected_at: model.dateTime().nullable(),
    /** Set by catalog.version.updated; cleared by a completed catalog import. */
    catalog_stale_at: model.dateTime().nullable(),
    /** Which side owns products, variants and prices: `medusa` pushes to Square, `square` imports items and variations. */
    catalog_source: model.enum(["medusa", "square", "none"]).default("square"),
    customers_mode: model.enum(["link_by_email", "none"]).default("link_by_email"),
    orders_mode: model.enum(["import", "none"]).default("import"),
  })
  .indexes([
    { on: ["merchant_id"], unique: true, where: "state = 'active' AND deleted_at IS NULL" },
    { on: ["organization_id"], unique: true, where: "state = 'active' AND deleted_at IS NULL" },
  ])

/** A Square location the merchant selected as a stock location, and which side owns its stock. */
export const SquareLocationMap = model
  .define("square_location_map", {
    id: model.id({ prefix: "sqloc" }).primaryKey(),
    binding_id: model.text(),
    square_location_id: model.text(),
    stock_location_id: model.text(),
    inventory_direction: model.enum(["square_to_medusa", "medusa_to_square", "none"]),
    /** Region (currency, tax) and sales channel the point of sale sells from at this location. */
    region_id: model.text().nullable(),
    sales_channel_id: model.text().nullable(),
  })
  .indexes([
    { on: ["binding_id", "square_location_id"], unique: true },
    // A Medusa stock location follows at most one Square location, so one sale is never pushed twice.
    { on: ["stock_location_id"], unique: true },
  ])

/** A Square item variation registered to one Medusa variant and its inventory item. */
export const SquareVariationMap = model
  .define("square_variation_map", {
    id: model.id({ prefix: "sqvar" }).primaryKey(),
    binding_id: model.text(),
    square_item_id: model.text(),
    square_variation_id: model.text(),
    square_version: model.text(),
    sku: model.text().nullable(),
    variant_id: model.text(),
    inventory_item_id: model.text().nullable(),
    source: model.enum(["sku_match", "manual", "medusa_export", "square_import"]),
  })
  .indexes([
    { on: ["binding_id", "square_variation_id"], unique: true },
    { on: ["binding_id", "variant_id"], unique: true },
    { on: ["binding_id", "inventory_item_id"] },
  ])

/** Durable webhook inbox: one row per Square event id, however often Square delivers it. */
export const SquareInboxEvent = model
  .define("square_inbox_event", {
    id: model.id({ prefix: "sqin" }).primaryKey(),
    binding_id: model.text().nullable(),
    merchant_id: model.text(),
    event_id: model.text(),
    event_type: model.text(),
    occurred_at: model.dateTime(),
    payload: model.json(),
    status: model.enum(["pending", "processed", "ignored", "conflict", "failed"]),
    status_reason: model.text().nullable(),
    attempts: model.number().default(0),
    duplicate_count: model.number().default(0),
    processed_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["merchant_id", "event_id"], unique: true },
    { on: ["status", "occurred_at"] },
  ])

/** Newest Square inventory count applied per variation and location: older counts never overwrite it. */
export const SquareStockWatermark = model
  .define("square_stock_watermark", {
    id: model.id({ prefix: "sqstk" }).primaryKey(),
    binding_id: model.text(),
    square_variation_id: model.text(),
    square_location_id: model.text(),
    calculated_at: model.dateTime(),
    quantity: model.text(),
    event_id: model.text(),
  })
  .indexes([{ on: ["binding_id", "square_variation_id", "square_location_id"], unique: true }])

/** Durable outbox of writes to Square, each with the idempotency key Square deduplicates on. */
export const SquareOutbox = model
  .define("square_outbox", {
    id: model.id({ prefix: "sqout" }).primaryKey(),
    binding_id: model.text(),
    kind: model.enum(["inventory_adjustment"]),
    idempotency_key: model.text(),
    payload: model.json(),
    status: model.enum(["pending", "sent", "failed", "cancelled"]),
    attempts: model.number().default(0),
    last_error: model.text().nullable(),
    next_attempt_at: model.dateTime().nullable(),
    sent_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["idempotency_key"], unique: true },
    { on: ["status", "next_attempt_at"] },
  ])

/** A POS order imported for reporting and reconciliation. It is never charged again and never moves stock. */
export const SquareExternalOrder = model
  .define("square_external_order", {
    id: model.id({ prefix: "sqord" }).primaryKey(),
    binding_id: model.text(),
    square_order_id: model.text(),
    square_version: model.text(),
    location_id: model.text().nullable(),
    state: model.text(),
    square_customer_id: model.text().nullable(),
    total_minor: model.number().nullable(),
    tax_minor: model.number().nullable(),
    discount_minor: model.number().nullable(),
    currency: model.text().nullable(),
    /** Set when the order came from this starter's point of sale and Medusa holds it. */
    medusa_order_id: model.text().nullable(),
  })
  .indexes([{ on: ["binding_id", "square_order_id"], unique: true }])

/** A Square payment as recorded (never created) by Medusa. */
export const SquareExternalPayment = model
  .define("square_external_payment", {
    id: model.id({ prefix: "sqpay" }).primaryKey(),
    binding_id: model.text(),
    payment_id: model.text(),
    square_order_id: model.text(),
    location_id: model.text().nullable(),
    amount_minor: model.number(),
    currency: model.text(),
    status: model.text(),
    source_updated_at: model.dateTime(),
  })
  .indexes([{ on: ["binding_id", "payment_id"], unique: true }])

export const SquareExternalRefund = model
  .define("square_external_refund", {
    id: model.id({ prefix: "sqref" }).primaryKey(),
    binding_id: model.text(),
    refund_id: model.text(),
    payment_id: model.text(),
    square_order_id: model.text().nullable(),
    amount_minor: model.number(),
    currency: model.text(),
    status: model.text(),
    source_updated_at: model.dateTime(),
  })
  .indexes([{ on: ["binding_id", "refund_id"], unique: true }])

/** A Square customer linked to an existing Medusa customer by email. Medusa never creates a customer from Square. */
export const SquareCustomerMap = model
  .define("square_customer_map", {
    id: model.id({ prefix: "sqcus" }).primaryKey(),
    binding_id: model.text(),
    square_customer_id: model.text(),
    square_version: model.text(),
    /** SHA-256 of the normalized email; the address itself is not stored here. */
    email_hash: model.text().nullable(),
    customer_id: model.text().nullable(),
    square_deleted: model.boolean().default(false),
    // Separate from order-sync matching. No existing rows are grandfathered in.
    booking_customer_id: model.text().nullable(),
    booking_consent_ref: model.text().nullable(),
    booking_consent_expires_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["binding_id", "square_customer_id"], unique: true },
    { on: ["binding_id", "booking_customer_id"], unique: true, where: "booking_customer_id IS NOT NULL AND deleted_at IS NULL" },
    { on: ["booking_consent_ref"], unique: true, where: "booking_consent_ref IS NOT NULL AND deleted_at IS NULL" },
  ])
  .checks([{ name: "square_customer_map_booking_consent_complete", expression: "(booking_customer_id IS NULL AND booking_consent_ref IS NULL AND booking_consent_expires_at IS NULL) OR (booking_customer_id IS NOT NULL AND btrim(booking_customer_id) <> '' AND booking_consent_ref IS NOT NULL AND btrim(booking_consent_ref) <> '' AND booking_consent_expires_at IS NOT NULL)" }])

/** Something the sync refused to decide alone; staff resolve it from the dashboard. */
export const SquareConflict = model
  .define("square_conflict", {
    id: model.id({ prefix: "sqcfl" }).primaryKey(),
    binding_id: model.text(),
    kind: model.text(),
    subject: model.text(),
    detail: model.json(),
    status: model.enum(["open", "resolved"]),
    occurrences: model.number().default(1),
  })
  .indexes([{ on: ["binding_id", "kind", "subject"], unique: true }])

/** A Square object other than a variation, mapped to its Medusa counterpart (categories) or kept for reference (modifier lists). */
export const SquareObjectMap = model
  .define("square_object_map", {
    id: model.id({ prefix: "sqobj" }).primaryKey(),
    binding_id: model.text(),
    kind: model.enum(["item", "category", "modifier_list"]),
    square_object_id: model.text(),
    square_version: model.text(),
    /** Medusa product or product category id; null for a modifier list, which Medusa has no model for. */
    medusa_id: model.text().nullable(),
    name: model.text().nullable(),
    detail: model.json().nullable(),
  })
  .indexes([
    { on: ["binding_id", "kind", "square_object_id"], unique: true },
    { on: ["binding_id", "kind", "medusa_id"], unique: true, where: "medusa_id IS NOT NULL AND deleted_at IS NULL" },
  ])

/** Who or what changed sync or point-of-sale state. Append only. */
export const SquareAuditEvent = model
  .define("square_audit_event", {
    id: model.id({ prefix: "sqaud" }).primaryKey(),
    binding_id: model.text().nullable(),
    /** A Medusa user id, or `system` for jobs and webhooks. */
    actor: model.text(),
    action: model.text(),
    subject: model.text().nullable(),
    detail: model.json(),
  })
  .indexes([{ on: ["binding_id", "created_at"] }])
