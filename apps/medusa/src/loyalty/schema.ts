// Tables for merchant loyalty and marketing consent, in Medusa's database next
// to the orders they refer to. Installed by src/migration-scripts/loyalty-ledger.ts,
// which `medusa db:migrate` runs once; every statement is idempotent so a
// test or a re-run can apply it again.
//
// Ledger invariants (checked by verifyAccount in ./ledger.ts):
// - loyalty_account.balance is the sum of the account's ledger points.
// - The `remaining` of the account's lots (positive entries) sums to
//   max(balance, 0). A reversal after the points were spent leaves a
//   negative balance, which later earnings pay down before they form a lot.
// - (merchant_id, idempotency_key) is unique: every retry of one business
//   event is the same row.
export const LOYALTY_SCHEMA = `
  create table if not exists loyalty_program (
    merchant_id text primary key,
    sales_channel_id text not null unique,
    enabled boolean not null default false,
    policy_version text not null,
    currency_code text not null check (currency_code ~ '^[a-z]{3}$'),
    points_per_unit integer not null check (points_per_unit between 0 and 10000),
    expiry_days integer check (expiry_days between 1 and 3650),
    points_per_credit_unit integer not null check (points_per_credit_unit > 0),
    min_redeem_points integer not null default 0 check (min_redeem_points >= 0),
    tiers jsonb not null default '[]'::jsonb,
    abandoned_cart_after_minutes integer check (abandoned_cart_after_minutes between 15 and 10080),
    updated_at timestamptz not null default now()
  );

  create table if not exists loyalty_membership (
    merchant_id text not null references loyalty_program (merchant_id),
    customer_id text not null,
    status text not null check (status in ('active', 'cancelled')),
    enrolled_at timestamptz not null,
    cancelled_at timestamptz,
    primary key (merchant_id, customer_id)
  );

  create table if not exists loyalty_account (
    merchant_id text not null references loyalty_program (merchant_id),
    customer_id text not null,
    balance bigint not null default 0,
    lifetime_points bigint not null default 0 check (lifetime_points >= 0),
    updated_at timestamptz not null default now(),
    primary key (merchant_id, customer_id)
  );

  create table if not exists loyalty_ledger_entry (
    id bigint generated always as identity primary key,
    merchant_id text not null,
    customer_id text not null,
    kind text not null check (kind in ('earn', 'reversal', 'redeem', 'release', 'expiry', 'adjust', 'forfeit')),
    points integer not null check (points <> 0),
    remaining integer not null default 0 check (remaining >= 0 and remaining <= greatest(points, 0)),
    idempotency_key text not null,
    source_type text not null,
    source_id text not null,
    policy_version text,
    related_entry_id bigint references loyalty_ledger_entry (id),
    -- For an earn: the order total in cents when it was placed. Refunds are
    -- reversed as a share of this, so later order edits cannot move it.
    basis_cents bigint check (basis_cents >= 0),
    occurred_at timestamptz not null,
    expires_at timestamptz,
    note text check (char_length(note) <= 200),
    created_at timestamptz not null default now(),
    unique (merchant_id, idempotency_key),
    foreign key (merchant_id, customer_id) references loyalty_account (merchant_id, customer_id)
  );
  create index if not exists loyalty_ledger_entry_history_idx
    on loyalty_ledger_entry (merchant_id, customer_id, id desc);
  create index if not exists loyalty_ledger_entry_lots_idx
    on loyalty_ledger_entry (merchant_id, customer_id, expires_at, id) where remaining > 0;
  create index if not exists loyalty_ledger_entry_expiring_idx
    on loyalty_ledger_entry (expires_at, id) where remaining > 0 and expires_at is not null;
  create index if not exists loyalty_ledger_entry_related_idx
    on loyalty_ledger_entry (related_entry_id) where related_entry_id is not null;

  -- Marketing consent is its own record, apart from the transactional
  -- notification preferences: an order update never needs it, and a
  -- marketing message never goes out without an opt-in here.
  create table if not exists marketing_consent (
    merchant_id text not null,
    customer_id text not null,
    status text not null check (status in ('opted_in', 'opted_out')),
    source text not null check (char_length(source) <= 64),
    updated_at timestamptz not null,
    primary key (merchant_id, customer_id)
  );
  create table if not exists marketing_consent_event (
    id bigint generated always as identity primary key,
    merchant_id text not null,
    customer_id text not null,
    status text not null check (status in ('opted_in', 'opted_out')),
    source text not null,
    created_at timestamptz not null
  );
  create index if not exists marketing_consent_event_customer_idx
    on marketing_consent_event (merchant_id, customer_id, id desc);

  -- One row per marketing message that might go out. The unique dedupe key
  -- is what makes a send happen at most once.
  create table if not exists marketing_send (
    id bigint generated always as identity primary key,
    merchant_id text not null,
    kind text not null check (kind in ('abandoned_cart', 'campaign')),
    dedupe_key text not null,
    customer_id text not null,
    subject_id text not null,
    status text not null check (status in ('pending', 'enqueued', 'suppressed')),
    reason text,
    send_after timestamptz not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (merchant_id, dedupe_key)
  );
  create index if not exists marketing_send_pending_idx on marketing_send (send_after, id) where status = 'pending';
  create index if not exists marketing_send_subject_idx on marketing_send (merchant_id, subject_id);
`
