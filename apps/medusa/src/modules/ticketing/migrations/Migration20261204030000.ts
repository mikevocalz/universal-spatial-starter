import { Migration } from "@medusajs/framework/mikro-orm/migrations"

// Rules the data model language cannot state, written by hand after the
// generated table migration:
//
// 1. One live reservation per seat and session. "Live" matches the LIVE
//    condition in capacity.ts: held, sold, or refunded without restocking.
//    capacity.ts already serialises sales per session with SELECT ... FOR
//    UPDATE; this index makes a second sale of a seat impossible even for a
//    write that skips that code.
// 2. A Square payment pays for one hold. (A Medusa payment may cover several
//    holds of one cart, so the rule is Square-only.)
// 3. Every row carries the business of its parent. Each parent gets a unique
//    (id, business_id) key and each child a composite foreign key onto it, so
//    the database refuses, for example, a hold of business B on a session of
//    business A, whatever the application sends.
// 4. Amounts and counts that cannot be negative.
const BUSINESS_LINKS: [child: string, column: string, parent: string][] = [
  ["ticketing_section", "venue_id", "ticketing_venue"],
  ["ticketing_seat", "section_id", "ticketing_section"],
  ["ticketing_event", "venue_id", "ticketing_venue"],
  ["ticketing_session", "event_id", "ticketing_event"],
  ["ticketing_ticket_type", "session_id", "ticketing_session"],
  ["ticketing_ticket_type", "section_id", "ticketing_section"],
  ["ticketing_add_on", "event_id", "ticketing_event"],
  ["ticketing_hold", "session_id", "ticketing_session"],
  ["ticketing_reservation", "hold_id", "ticketing_hold"],
  ["ticketing_reservation", "session_id", "ticketing_session"],
  ["ticketing_reservation", "ticket_type_id", "ticketing_ticket_type"],
  ["ticketing_credential", "reservation_id", "ticketing_reservation"],
  ["ticketing_credential", "session_id", "ticketing_session"],
  ["ticketing_payment", "hold_id", "ticketing_hold"],
  ["ticketing_refund", "payment_id", "ticketing_payment"],
  ["ticketing_delivery", "hold_id", "ticketing_hold"],
  ["ticketing_hold", "promoter_id", "ticketing_promoter"],
]

const PARENTS = [...new Set(BUSINESS_LINKS.map(([, , parent]) => parent))]

const CHECKS: [table: string, name: string, condition: string][] = [
  ["ticketing_section", "ticketing_section_capacity_check", "capacity >= 0"],
  ["ticketing_session", "ticketing_session_capacity_check", "capacity >= 0 and ends_at > starts_at"],
  ["ticketing_ticket_type", "ticketing_ticket_type_counts_check", "admits >= 1 and allotment >= 0"],
  ["ticketing_hold", "ticketing_hold_amount_check", "amount_minor >= 0"],
  ["ticketing_reservation", "ticketing_reservation_counts_check", "people >= 1 and unit_amount_minor >= 0"],
  ["ticketing_credential", "ticketing_credential_admits_check", "admits >= 1"],
  ["ticketing_payment", "ticketing_payment_amounts_check", "amount_minor >= 0 and refunded_minor >= 0 and refunded_minor <= amount_minor"],
  ["ticketing_refund", "ticketing_refund_amount_check", "amount_minor >= 0"],
  ["ticketing_promoter", "ticketing_promoter_fields_check", "tracking_code ~ '^[a-z0-9-]{3,40}$' and (commission_bps is null or commission_bps between 0 and 10000)"],
]

export class Migration20261204030000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create unique index if not exists "IDX_ticketing_reservation_live_seat" on "ticketing_reservation" ("session_id", "seat_id")
        where seat_id is not null and deleted_at is null and (status in ('held', 'sold') or (status = 'refunded' and not restocked));`,
    )
    this.addSql(
      `create unique index if not exists "IDX_ticketing_payment_square_payment" on "ticketing_payment" ("provider_payment_id")
        where provider = 'square' and deleted_at is null;`,
    )
    for (const parent of PARENTS) {
      this.addSql(`alter table "${parent}" add constraint "${parent}_id_business_key" unique ("id", "business_id");`)
    }
    for (const [child, column, parent] of BUSINESS_LINKS) {
      this.addSql(
        `alter table "${child}" add constraint "${child}_${column}_business_fkey" foreign key ("${column}", "business_id") references "${parent}" ("id", "business_id");`,
      )
    }
    for (const [table, name, condition] of CHECKS) {
      this.addSql(`alter table "${table}" add constraint "${name}" check (${condition});`)
    }
  }

  override async down(): Promise<void> {
    for (const [table, name] of CHECKS) this.addSql(`alter table "${table}" drop constraint if exists "${name}";`)
    for (const [child, column] of BUSINESS_LINKS) this.addSql(`alter table "${child}" drop constraint if exists "${child}_${column}_business_fkey";`)
    for (const parent of PARENTS) this.addSql(`alter table "${parent}" drop constraint if exists "${parent}_id_business_key";`)
    this.addSql(`drop index if exists "IDX_ticketing_payment_square_payment";`)
    this.addSql(`drop index if exists "IDX_ticketing_reservation_live_seat";`)
  }
}
