# Concierge avatar worker

Runs the Atelier concierge's video avatar: a Synthesia Interactive Avatar in a room Synthesia hosts, voiced by Gemini Live. Payload is the only caller (`POST /payload-api/atelier-concierge/avatar`, signed-in customers only). See the media section of [docs/ATELIER_AI_CONCIERGE.md](../../docs/ATELIER_AI_CONCIERGE.md).

This is a Python service, not a pnpm workspace package. `agent.py` comes from Synthesia's [hosted-room quickstart](https://github.com/synthesia-ai/interactive-avatar-quickstarts/tree/main/hosted-room) with Gemini Live (`livekit-agents[google]`, voice Charon) in place of OpenAI Realtime.

## Run

Python 3.10 or newer.

```bash
cd apps/concierge-avatar
python -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env   # fill it in; never commit it
set -a && . ./.env && set +a
.venv/bin/python worker.py
```

On python.org builds of Python 3.13 on macOS, outbound HTTPS fails until you point OpenSSL at certifi's bundle: `export SSL_CERT_FILE="$(.venv/bin/python -c 'import certifi; print(certifi.where())')"`.

Then set these on Payload and restart it:

```bash
ATELIER_CONCIERGE_AVATAR_ENABLED=true
ATELIER_AVATAR_WORKER_URL=http://127.0.0.1:8787
ATELIER_AVATAR_WORKER_SECRET=<the worker's secret>
```

The Inbox shows "Talk to Atelier AI on video" to signed-in customers on the web.

## API

`POST /sessions` with `Authorization: Bearer $ATELIER_AVATAR_WORKER_SECRET` and `{"customer": "<Payload user id>"}`.

| Status | Body | Meaning |
| --- | --- | --- |
| 201 | `{"url", "token"}` | Room URL and participant token for the browser. Join within 60 seconds. |
| 400 | `{"error": "invalid-request"}` | Missing or malformed customer id. |
| 401 | `{"error": "unauthorized"}` | Wrong or missing secret. |
| 409 | `{"error": "existing-session"}` | This customer already has a session running. |
| 429 | `{"error": "capacity"}` | `ATELIER_AVATAR_MAX_SESSIONS` reached, or Synthesia's concurrency limit. |
| 502 | `{"error": "unavailable"}` | Synthesia refused or failed. The log has its `code` and `requestId`. |

`GET /health` answers `{"ok": true}`.

The agent token never leaves this process. Each session bills from when the agent joins until it leaves; it leaves when the customer does, when the room closes, or after 60 seconds if nobody joins. Shutting the worker down makes every agent leave.

## Test

```bash
.venv/bin/python -m unittest test_worker.py
```

The tests run the worker against a local fake of Synthesia's `POST /sessions`; nothing is billed.
