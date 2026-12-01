# Shared redesign backend

One Payload + Medusa backend for every redesign lane, on fixed ports away from the defaults (3000, 9000, 5173, 8081, 7001 stay free). Started 2026-11-30 from the clone `/Volumes/QNX/work/atelier-redesign` at `7c9254a0` (owner's `feat/atelier-native-spatial-navigation` tip plus the audit docs commit). No secret is in this file. The values live in gitignored files:

- `/Volumes/QNX/work/atelier-redesign/.env.local`: the web app and Payload.
- `/Volumes/QNX/work/atelier-redesign/apps/medusa/.env`: Medusa.
- `/Volumes/QNX/work/redesign-stack.env` (mode 600, outside the repo): a copy of the `.env.local` values for other clones. Load it with `set -a; source /Volumes/QNX/work/redesign-stack.env; set +a`.

## Ports

| Port | What | Process |
| --- | --- | --- |
| 54329 | Postgres 18 (already running; not started by this lane) | databases `atelier_redesign_payload` (schema `payload`) and `atelier_redesign_medusa` |
| 3150 | CMS host: `apps/web` production build serving `/payload-api` (Payload REST and auth) and `/api/revalidate` | `next start -p 3150`, build in `apps/web/.next-stack` (gitignored, kept apart from `.next` so lanes can rebuild `apps/web` without touching it) |
| 9150 | Medusa store API (`medusa develop -p 9150`). Admin is off (`MEDUSA_DISABLE_ADMIN=true`), so 9151 is unused | `apps/medusa` |
| 3201, 3202, 3203 | Reserved: direction lanes | |
| 3210 | Reserved: platform lane | |
| 3220 | Reserved: motion lane | |
| 3300 | Reserved: owner review | |

Medusa's `STORE_CORS` and `AUTH_CORS` and Payload's `BETTER_AUTH_TRUSTED_ORIGINS` list 3150, 3201 to 3203, 3210, 3220 and 3300. A lane on any other port gets CORS errors from Medusa.

## Pointing a web lane at this backend

Payload is not a separate server here: it runs inside `apps/web` (`apps/web/app/payload-api/[...slug]/route.ts`), and the storefront reads `/payload-api` from its own origin (`packages/app/content/origin.ts`). So a lane's own `apps/web` build talks to the shared Postgres directly for content, and to Medusa on 9150 for commerce. A lane needs these variables (all in `redesign-stack.env`):

| Variable | Value or source |
| --- | --- |
| `DATABASE_URL` | the shared Payload database, `atelier_redesign_payload` on 127.0.0.1:54329 |
| `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, `REVALIDATE_SECRET` | from the env file; use the same values so the lanes and the CMS host agree |
| `NEXT_PUBLIC_SITE_URL`, `BETTER_AUTH_URL`, `EXPO_PUBLIC_APP_URL` | **override per lane** with the lane's own port. In a production start, `BETTER_AUTH_URL` must be `https://` (`packages/payload/src/auth/env.ts:75`); use `https://localhost:<port>` (see `BLOCKERS.md` B2) |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `MEDUSA_BACKEND_URL` | `http://localhost:9150` |
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `MEDUSA_PUBLISHABLE_KEY` | the "ATELIER Web storefront" key, in the env file. Its row is `api_key` where `title = 'ATELIER Web storefront'` in `atelier_redesign_medusa`, linked to the sales channel that holds all 51 products |
| `NEXT_PUBLIC_MEDUSA_REGION_ID`, `MEDUSA_REGION_ID` | the United States region id, in the env file |
| `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_PASSWORD`, `BUNNY_CDN_URL` | placeholders, only so a production start passes `packages/payload/src/env.ts:151`. Uploads fail; the seeded photographs are bundled and render |
| `ATELIER_LABS` | empty (production behaviour). Set `1` for a lane that must show `/labs/directions/*` |
| `NEXT_DIST_DIR` | set a lane-specific value (for example `.next-3201`) when several lanes build in the same clone |

Run a lane: `source /Volumes/QNX/work/atelier-w3-env.sh`, load the env file, override the three URL variables, then `cd apps/web && NEXT_DIST_DIR=.next-<port> node scripts/next.mjs build && NEXT_DIST_DIR=.next-<port> node scripts/next.mjs start -p <port>`. `scripts/next.mjs` also loads the clone's root `.env.local`. Variables already in the shell win over that file (`tooling/env.mjs`), so the sourced values apply.

Medusa reads Payload content (`payload_product` on store products) through `PAYLOAD_SERVER_URL=http://localhost:3150/payload-api` with a service-account key, so the CMS host on 3150 must be up for product pages to carry their Payload copy.

## Health checks

```bash
# Medusa: 200
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:9150/health
# Payload: the published home page
curl -s 'http://localhost:3150/payload-api/pages?where%5Bslug%5D%5Bequals%5D=home&depth=0' | python3 -c "import json,sys;p=json.load(sys.stdin)['docs'][0];print(p['_status'],p['hero']['heading'])"
# Medusa price plus Payload link (key from the env file)
set -a; source /Volumes/QNX/work/redesign-stack.env; set +a
curl -s "http://localhost:9150/store/products?handle=arc-sofa&region_id=$NEXT_PUBLIC_MEDUSA_REGION_ID&fields=handle,*variants.calculated_price,*payload_product" -H "x-publishable-api-key: $NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY" | python3 -c "import json,sys;p=json.load(sys.stdin)['products'][0];print(p['variants'][0]['calculated_price']['calculated_amount'],bool(p.get('payload_product')))"
```

Last check, 2026-11-30: Medusa `/health` 200; Payload `published Furniture made to stay`; Medusa `3495 True`; CMS host `/shop` 200, `/products/arc-sofa` 200, `/` 307 to `/home` (the rebased tree's root redirect); Medusa answered `Access-Control-Allow-Origin: http://localhost:3201` for a lane origin.

Logs: `/Volumes/QNX/work/atelier-redesign-logs/stack-medusa.log`, `stack-web.log`, `stack-web-build.log`.

## Restart

```bash
# Stop: find the PIDs on the two ports, check they are these processes, then kill them
lsof -nP -iTCP:9150 -sTCP:LISTEN; lsof -nP -iTCP:3150 -sTCP:LISTEN
# Medusa (the SWC cache must be a user-owned path; BLOCKERS.md B1)
source /Volumes/QNX/work/atelier-w3-env.sh
cd /Volumes/QNX/work/atelier-redesign/apps/medusa
SWC_NATIVE_BINDING_CACHE=$HOME/Library/Caches/swc-native MEDUSA_DISABLE_TELEMETRY=true PORT=9150 \
  node_modules/.bin/medusa develop -p 9150 > /Volumes/QNX/work/atelier-redesign-logs/stack-medusa.log 2>&1 &
# CMS host (rebuild only when apps/web or packages changed)
cd /Volumes/QNX/work/atelier-redesign/apps/web
NEXT_DIST_DIR=.next-stack node scripts/next.mjs build
NEXT_DIST_DIR=.next-stack node scripts/next.mjs start -p 3150 > /Volumes/QNX/work/atelier-redesign-logs/stack-web.log 2>&1 &
# After a rebuild, refresh product pages cached while the CMS host was down
curl -s -X POST http://localhost:3150/api/revalidate -H "x-revalidate-secret: $REVALIDATE_SECRET" \
  -H 'content-type: application/json' -d '{"tags":["products"]}'
```

Check the ports are free (`lsof -i :<port>`) before binding. Never stop the Postgres on 54329; it is shared with other sessions.

## Data

- Copied on 2026-11-30 with `createdb -T` from `atelier_starter_local_payload` and `atelier_starter_local_medusa` (seeded earlier that day). The rebase brought no new Payload migration (the two edited migrations changed only their `down` steps) and no field change, so no re-seed was run. `payload_migrations` ends at `20261130_043907_w9_studio_plus`.
- Payload: page `home` published (hero, bento B1, product rail, CTA), 51 products, 106 media rows with bundled photographs.
- Medusa: 51 published products, US region, three publishable keys (Default, ATELIER Web storefront, ATELIER App).
- Service account "redesign-audit medusa sync" (id 3) holds Medusa's Payload key; id 2 is an unused duplicate (`BLOCKERS.md` B3).
- A lane that changes the Payload schema must run migrations against `atelier_redesign_payload` and say so here, since every lane shares it.
