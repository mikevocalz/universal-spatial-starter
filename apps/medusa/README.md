# apps/medusa

ATELIER's commerce engine: Medusa 2.23.1 on Postgres, and nothing else. There is no Redis to install or configure, in development or production ([ADR 0013](../../docs/adr/0013-medusa-on-postgres-only.md)).

## First run

You need Node 24 (`.nvmrc`), pnpm, and a Postgres 13 or newer that you can create a database on.

```sh
pnpm install
cp apps/medusa/.env.example apps/medusa/.env
# Set DATABASE_URL in apps/medusa/.env to an empty database, for example
#   postgresql://<user>@localhost:5432/medusa
createdb medusa
pnpm --filter medusa db:migrate
pnpm --filter medusa seed
pnpm --filter medusa dev        # http://localhost:9000, admin at /app
pnpm --filter medusa exec medusa user -e <you@example.com> -p <password>   # a staff login
```

The event bus, the workflow engine, locking and the caches create their own tables (schemas `medusa_infra` and `medusa_jobs`) on first start.

## Tests

```sh
pnpm --filter medusa test                     # unit specs only
DB_HOST=localhost DB_PORT=5432 DB_USERNAME=<user> pnpm --filter medusa test        # plus the checkout suites
DB_HOST=localhost DB_PORT=5432 DB_USERNAME=<user> pnpm --filter medusa test:infra  # two servers and a worker, killed and restarted
```

## Production

Set `DATABASE_URL` (Neon's pooled host), `DATABASE_URL_UNPOOLED` (the direct host), `JWT_SECRET`, `COOKIE_SECRET`, the three CORS origins and the Better Auth variables; `src/env.ts` names any that are missing. Run one process with `MEDUSA_WORKER_MODE=worker` and one or more with `server`. Pool sizes, queues and recovery: [docs/runbooks/medusa-postgres.md](../../docs/runbooks/medusa-postgres.md).
