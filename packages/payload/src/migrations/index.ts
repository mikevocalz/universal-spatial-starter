import * as rowIDs from './20261213_165000_payload_row_ids.ts';
import * as migration_20261129_154419_initial from './20261129_154419_initial.ts';
import * as migration_20261129_175334_two_factor from './20261129_175334_two_factor.ts';
import * as migration_20261129_191019_storefront_content from './20261129_191019_storefront_content.ts';
import * as migration_20261129_210657_service_accounts_and_product_sync from './20261129_210657_service_accounts_and_product_sync.ts';
import * as migration_20261129_221608_medusa_customer_link from './20261129_221608_medusa_customer_link.ts';
import * as migration_20261129_230636_commerce_stripe from './20261129_230636_commerce_stripe.ts';
import * as migration_20261129_231639_entitlements_sync from './20261129_231639_entitlements_sync.ts';
import * as migration_20261130_013435_webhook_events_transfer_server_event from './20261130_013435_webhook_events_transfer_server_event.ts';
import * as migration_20261130_020000_m5_wishlists_drop_bags from './20261130_020000_m5_wishlists_drop_bags.ts';
import * as migration_20261130_023148_w7_room_layout_showroom from './20261130_023148_w7_room_layout_showroom.ts';
import * as migration_20261130_023531_inbox_and_consultations from './20261130_023531_inbox_and_consultations.ts';
import * as migration_20261130_043907_w9_studio_plus from './20261130_043907_w9_studio_plus.ts';
import * as migration_20261203_211720_crm_customer_records from './20261203_211720_crm_customer_records.ts';
import * as migration_20261203_211837_scheduling_revisions_outbox from './20261203_211837_scheduling_revisions_outbox.ts';

import * as concierge from './20261204_034000_atelier_concierge.ts';

import * as conciergeText from './20261204_040000_concierge_text.ts';

import * as catalogTaxonomy from './20261205_120000_catalog_taxonomy.ts';

import * as profilePhone from './20261207_040000_profile_phone.ts';

export const migrations = [
  {
    up: migration_20261129_154419_initial.up,
    down: migration_20261129_154419_initial.down,
    name: '20261129_154419_initial',
  },
  {
    up: migration_20261129_175334_two_factor.up,
    down: migration_20261129_175334_two_factor.down,
    name: '20261129_175334_two_factor',
  },
  {
    up: migration_20261129_191019_storefront_content.up,
    down: migration_20261129_191019_storefront_content.down,
    name: '20261129_191019_storefront_content',
  },
  {
    up: migration_20261129_210657_service_accounts_and_product_sync.up,
    down: migration_20261129_210657_service_accounts_and_product_sync.down,
    name: '20261129_210657_service_accounts_and_product_sync',
  },
  {
    up: migration_20261129_221608_medusa_customer_link.up,
    down: migration_20261129_221608_medusa_customer_link.down,
    name: '20261129_221608_medusa_customer_link',
  },
  {
    up: migration_20261129_230636_commerce_stripe.up,
    down: migration_20261129_230636_commerce_stripe.down,
    name: '20261129_230636_commerce_stripe',
  },
  {
    up: migration_20261129_231639_entitlements_sync.up,
    down: migration_20261129_231639_entitlements_sync.down,
    name: '20261129_231639_entitlements_sync',
  },
  {
    up: migration_20261130_013435_webhook_events_transfer_server_event.up,
    down: migration_20261130_013435_webhook_events_transfer_server_event.down,
    name: '20261130_013435_webhook_events_transfer_server_event',
  },
  {
    up: migration_20261130_020000_m5_wishlists_drop_bags.up,
    down: migration_20261130_020000_m5_wishlists_drop_bags.down,
    name: '20261130_020000_m5_wishlists_drop_bags',
  },
  {
    up: migration_20261130_023148_w7_room_layout_showroom.up,
    down: migration_20261130_023148_w7_room_layout_showroom.down,
    name: '20261130_023148_w7_room_layout_showroom',
  },
  {
    up: migration_20261130_023531_inbox_and_consultations.up,
    down: migration_20261130_023531_inbox_and_consultations.down,
    name: '20261130_023531_inbox_and_consultations',
  },
  {
    up: migration_20261130_043907_w9_studio_plus.up,
    down: migration_20261130_043907_w9_studio_plus.down,
    name: '20261130_043907_w9_studio_plus',
  },
  {
    up: migration_20261203_211720_crm_customer_records.up,
    down: migration_20261203_211720_crm_customer_records.down,
    name: '20261203_211720_crm_customer_records',
  },
  {
    up: migration_20261203_211837_scheduling_revisions_outbox.up,
    down: migration_20261203_211837_scheduling_revisions_outbox.down,
    name: '20261203_211837_scheduling_revisions_outbox',
  },
  { up: concierge.up, down: concierge.down, name: '20261204_034000_atelier_concierge' },
  { up: conciergeText.up, down: conciergeText.down, name: '20261204_040000_concierge_text' },
  { up: catalogTaxonomy.up, down: catalogTaxonomy.down, name: '20261205_120000_catalog_taxonomy' },
  { up: profilePhone.up, down: profilePhone.down, name: '20261207_040000_profile_phone' },
  { up: rowIDs.up, down: rowIDs.down, name: '20261213_165000_payload_row_ids' },
];
