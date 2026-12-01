import * as migration_20261129_154419_initial from './20261129_154419_initial';
import * as migration_20261129_175334_two_factor from './20261129_175334_two_factor';
import * as migration_20261129_191019_storefront_content from './20261129_191019_storefront_content';
import * as migration_20261129_210657_service_accounts_and_product_sync from './20261129_210657_service_accounts_and_product_sync';
import * as migration_20261129_221608_medusa_customer_link from './20261129_221608_medusa_customer_link';
import * as migration_20261129_230636_commerce_stripe from './20261129_230636_commerce_stripe';
import * as migration_20261129_231639_entitlements_sync from './20261129_231639_entitlements_sync';
import * as migration_20261130_013435_webhook_events_transfer_server_event from './20261130_013435_webhook_events_transfer_server_event';
import * as migration_20261130_020000_m5_wishlists_drop_bags from './20261130_020000_m5_wishlists_drop_bags';
import * as migration_20261130_023148_w7_room_layout_showroom from './20261130_023148_w7_room_layout_showroom';
import * as migration_20261130_023531_inbox_and_consultations from './20261130_023531_inbox_and_consultations';
import * as migration_20261130_043907_w9_studio_plus from './20261130_043907_w9_studio_plus';
import * as migration_20261201_032916_redesign_platform_blocks from './20261201_032916_redesign_platform_blocks';
import * as migration_20261201_054512_redesign_storefront_copy from './20261201_054512_redesign_storefront_copy';
import * as migration_20261201_120000_bento_sources from './20261201_120000_bento_sources';
import * as migration_20261201_174522_bento_sources_products from './20261201_174522_bento_sources_products';
import * as migration_20261201_175500_storefront_copy_bag_continue from './20261201_175500_storefront_copy_bag_continue';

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
    up: migration_20261201_032916_redesign_platform_blocks.up,
    down: migration_20261201_032916_redesign_platform_blocks.down,
    name: '20261201_032916_redesign_platform_blocks',
  },
  {
    up: migration_20261201_054512_redesign_storefront_copy.up,
    down: migration_20261201_054512_redesign_storefront_copy.down,
    name: '20261201_054512_redesign_storefront_copy',
  },
  {
    up: migration_20261201_120000_bento_sources.up,
    down: migration_20261201_120000_bento_sources.down,
    name: '20261201_120000_bento_sources',
  },
  {
    up: migration_20261201_174522_bento_sources_products.up,
    down: migration_20261201_174522_bento_sources_products.down,
    name: '20261201_174522_bento_sources_products'
  },
  {
    up: migration_20261201_175500_storefront_copy_bag_continue.up,
    down: migration_20261201_175500_storefront_copy_bag_continue.down,
    name: '20261201_175500_storefront_copy_bag_continue',
  },
];
