import { model } from "@medusajs/framework/utils"

// Point-of-sale ledger: staff roles, staff-built carts, checkouts and their
// Square payments, refunds, register sessions and cash movements. Every row
// carries its binding (one Square merchant for one organization), and every
// query filters on it, so one organization never reads another's rows. The
// engine (../pos.ts) writes these tables with SQL; each idempotency rule is
// one unique index here and one ON CONFLICT clause there.

/** A Medusa admin user's point-of-sale role in one organization. */
export const SquarePosStaff = model
  .define("square_pos_staff", {
    id: model.id({ prefix: "sqstaff" }).primaryKey(),
    organization_id: model.text(),
    user_id: model.text(),
    role: model.enum(["manager", "cashier", "viewer"]),
  })
  .indexes([{ on: ["organization_id", "user_id"], unique: true }])

/** A Medusa cart created by staff at a Square location. */
export const SquarePosCart = model
  .define("square_pos_cart", {
    id: model.id({ prefix: "sqcart" }).primaryKey(),
    binding_id: model.text(),
    cart_id: model.text(),
    square_location_id: model.text(),
    square_customer_id: model.text().nullable(),
    created_by: model.text(),
  })
  .indexes([{ on: ["cart_id"], unique: true }, { on: ["binding_id", "square_location_id"] }])

/** One attempt to take payment for a cart. At most one live attempt per cart. */
export const SquarePosCheckout = model
  .define("square_pos_checkout", {
    id: model.id({ prefix: "sqchk" }).primaryKey(),
    binding_id: model.text(),
    cart_id: model.text(),
    square_location_id: model.text(),
    register_id: model.text().nullable(),
    register_session_id: model.text().nullable(),
    idempotency_key: model.text(),
    /** SHA-256 of the request, so a reused key with a different body is refused. */
    request_hash: model.text(),
    mode: model.enum(["direct", "terminal", "mobile_payments_sdk"]),
    status: model.enum(["creating", "awaiting_payment", "paid", "completed", "failed", "canceled", "partially_refunded", "refunded"]),
    currency: model.text(),
    total_minor: model.number(),
    tax_minor: model.number(),
    discount_minor: model.number(),
    refunded_minor: model.number().default(0),
    square_order_id: model.text().nullable(),
    square_order_version: model.number().nullable(),
    terminal_checkout_id: model.text().nullable(),
    medusa_order_id: model.text().nullable(),
    failure_code: model.text().nullable(),
    square_customer_id: model.text().nullable(),
    note: model.text().nullable(),
    created_by: model.text(),
  })
  .indexes([
    { on: ["binding_id", "idempotency_key"], unique: true },
    // One live checkout per cart: a second attempt waits until the first failed or was canceled.
    { on: ["cart_id"], unique: true, where: "status NOT IN ('failed', 'canceled') AND deleted_at IS NULL" },
    { on: ["binding_id", "square_location_id", "created_at"] },
    { on: ["status", "updated_at"] },
  ])

/** One Square payment of a checkout (several for a split tender). */
export const SquarePosPayment = model
  .define("square_pos_payment", {
    id: model.id({ prefix: "sqpp" }).primaryKey(),
    binding_id: model.text(),
    checkout_id: model.text(),
    position: model.number(),
    tender_type: model.enum(["card", "gift_card", "cash", "terminal", "mobile_payments_sdk"]),
    amount_minor: model.number(),
    status: model.enum(["pending", "approved", "completed", "canceled", "failed"]),
    square_payment_id: model.text().nullable(),
    amount_tendered_minor: model.number().nullable(),
    change_minor: model.number().nullable(),
    card_brand: model.text().nullable(),
    last_4: model.text().nullable(),
    receipt_url: model.text().nullable(),
    failure_code: model.text().nullable(),
  })
  .indexes([
    { on: ["checkout_id", "position"], unique: true },
    { on: ["binding_id", "square_payment_id"], unique: true, where: "square_payment_id IS NOT NULL AND deleted_at IS NULL" },
  ])

/** A refund of one Square payment of a checkout. */
export const SquarePosRefund = model
  .define("square_pos_refund", {
    id: model.id({ prefix: "sqpr" }).primaryKey(),
    binding_id: model.text(),
    checkout_id: model.text(),
    payment_row_id: model.text(),
    square_payment_id: model.text(),
    /** The caller's key plus the payment, so one request refunding two payments makes two rows. */
    idempotency_key: model.text(),
    amount_minor: model.number(),
    status: model.enum(["pending", "completed", "rejected", "failed"]),
    square_refund_id: model.text().nullable(),
    /** Interac (Canada) only: the Terminal refund the buyer completes on the device, and that device. */
    terminal_refund_id: model.text().nullable(),
    device_id: model.text().nullable(),
    reason: model.text(),
    medusa_recorded: model.boolean().default(false),
    created_by: model.text(),
  })
  .indexes([
    { on: ["binding_id", "idempotency_key"], unique: true },
    { on: ["checkout_id"] },
    { on: ["binding_id", "terminal_refund_id"], unique: true, where: "terminal_refund_id IS NOT NULL AND deleted_at IS NULL" },
  ])

/** A cash drawer from opening float to closing count. */
export const SquareRegisterSession = model
  .define("square_register_session", {
    id: model.id({ prefix: "sqreg" }).primaryKey(),
    binding_id: model.text(),
    square_location_id: model.text(),
    register_id: model.text(),
    status: model.enum(["open", "closed"]),
    currency: model.text(),
    opening_float_minor: model.number(),
    counted_cash_minor: model.number().nullable(),
    expected_cash_minor: model.number().nullable(),
    idempotency_key: model.text(),
    opened_by: model.text(),
    opened_at: model.dateTime(),
    closed_by: model.text().nullable(),
    closed_at: model.dateTime().nullable(),
    note: model.text().nullable(),
  })
  .indexes([
    // One open session per register.
    { on: ["binding_id", "square_location_id", "register_id"], unique: true, where: "status = 'open' AND deleted_at IS NULL" },
    { on: ["binding_id", "idempotency_key"], unique: true },
  ])

/** Cash in or out of a register session. Sales, change and cash refunds are written by the checkout itself. */
export const SquareCashMovement = model
  .define("square_cash_movement", {
    id: model.id({ prefix: "sqcash" }).primaryKey(),
    binding_id: model.text(),
    session_id: model.text(),
    type: model.enum(["paid_in", "paid_out", "cash_sale", "change_given", "cash_refund"]),
    amount_minor: model.number(),
    reason: model.text().nullable(),
    checkout_id: model.text().nullable(),
    idempotency_key: model.text(),
    created_by: model.text(),
  })
  .indexes([{ on: ["binding_id", "idempotency_key"], unique: true }, { on: ["session_id"] }])
