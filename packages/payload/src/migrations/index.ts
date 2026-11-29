import * as migration_20261129_154419_initial from './20261129_154419_initial.ts';
import * as migration_20261129_185906_storefront_content from './20261129_185906_storefront_content.ts';

export const migrations = [
  {
    up: migration_20261129_154419_initial.up,
    down: migration_20261129_154419_initial.down,
    name: '20261129_154419_initial',
  },
  {
    up: migration_20261129_185906_storefront_content.up,
    down: migration_20261129_185906_storefront_content.down,
    name: '20261129_185906_storefront_content',
  },
];
