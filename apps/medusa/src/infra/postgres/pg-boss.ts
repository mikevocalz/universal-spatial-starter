// pg-boss ships only as an ES module, and this app is CommonJS (as Medusa's
// starter is). Node 20.19+ and 22.12+ load an ES module with require(), so
// the class comes in through require; its types come in with the
// resolution-mode attribute TypeScript needs for a CommonJS file.
import type * as PgBossTypes from "pg-boss" with { "resolution-mode": "import" }

// eslint-disable-next-line @typescript-eslint/no-require-imports -- the ES-module-only package is loaded through require, as described above
const pgBoss = require("pg-boss") as typeof PgBossTypes

// A value and a type of the same name, as a class declaration would give.
export const PgBoss = pgBoss.PgBoss
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type PgBoss = PgBossTypes.PgBoss
export type Db = PgBossTypes.Db
export type Job<T = object> = PgBossTypes.Job<T>
export type JobResult = PgBossTypes.JobResult
export type SendOptions = PgBossTypes.SendOptions
