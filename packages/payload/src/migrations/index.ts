import * as migration_20261129_154419_initial from './20261129_154419_initial.ts';
import * as migration_20261129_175334_two_factor from './20261129_175334_two_factor.ts';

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
];
