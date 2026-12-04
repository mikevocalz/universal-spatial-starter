"""Internal session service for the Atelier concierge video avatar.

Payload is the only caller. It authenticates the customer (Better Auth) and
forwards POST /sessions with the shared worker secret and the customer id.
This process holds the Synthesia and Gemini keys, starts one Synthesia hosted
room per call, runs the agent for it, and returns only the browser's room URL
and participant token. The agent token never leaves this process.

Run: python worker.py (binds 127.0.0.1 unless ATELIER_AVATAR_WORKER_HOST is set).
"""

from __future__ import annotations

import asyncio
import hmac
import logging
import os
import re
import sys
from collections.abc import Awaitable, Callable
from dataclasses import dataclass

import aiohttp
from aiohttp import web

logger = logging.getLogger("concierge-avatar.worker")

SESSIONS_URL = "https://developers.synthesia.io/api/interactive-avatars/sessions"
CUSTOMER = re.compile(r"^[1-9][0-9]{0,9}$")
DEPLOYMENT = re.compile(r"^dep_[A-Za-z0-9-]{1,64}$")
REQUIRED_ENV = (
    "SYNTHESIA_API_KEY",
    "SYNTHESIA_DEPLOYMENT_ID",
    "GOOGLE_API_KEY",
    "ATELIER_AVATAR_WORKER_SECRET",
)

RunAgent = Callable[[str, str], Awaitable[None]]


@dataclass(frozen=True)
class Settings:
    api_key: str
    deployment_id: str
    secret: str
    max_sessions: int
    sessions_url: str = SESSIONS_URL


def settings_from_env(env: dict[str, str]) -> Settings:
    if missing := [k for k in REQUIRED_ENV if not env.get(k)]:
        raise ValueError(f"missing environment: {', '.join(missing)}")
    if len(env["ATELIER_AVATAR_WORKER_SECRET"]) < 32:
        raise ValueError("ATELIER_AVATAR_WORKER_SECRET must be at least 32 characters")
    if not DEPLOYMENT.match(env["SYNTHESIA_DEPLOYMENT_ID"]):
        raise ValueError("SYNTHESIA_DEPLOYMENT_ID must start with dep_")
    max_sessions = int(env.get("ATELIER_AVATAR_MAX_SESSIONS", "2"))
    if not 1 <= max_sessions <= 20:
        raise ValueError("ATELIER_AVATAR_MAX_SESSIONS must be between 1 and 20")
    return Settings(
        api_key=env["SYNTHESIA_API_KEY"],
        deployment_id=env["SYNTHESIA_DEPLOYMENT_ID"],
        secret=env["ATELIER_AVATAR_WORKER_SECRET"],
        max_sessions=max_sessions,
    )


def _error(status: int, code: str) -> web.Response:
    return web.json_response({"error": code}, status=status, headers={"Cache-Control": "no-store"})


def create_app(settings: Settings, run_agent: RunAgent) -> web.Application:
    # Customer id -> running agent. Starting sessions count against the cap too,
    # so two concurrent requests cannot both take the last slot.
    sessions: dict[str, asyncio.Task[None]] = {}
    starting: set[str] = set()
    expected = f"Bearer {settings.secret}".encode()

    async def start(request: web.Request) -> web.Response:
        given = request.headers.get("Authorization", "").encode()
        if not hmac.compare_digest(given, expected):
            return _error(401, "unauthorized")
        try:
            body = await request.json()
        except ValueError:
            return _error(400, "invalid-request")
        customer = body.get("customer") if isinstance(body, dict) else None
        if not isinstance(customer, str) or not CUSTOMER.match(customer):
            return _error(400, "invalid-request")
        if customer in sessions or customer in starting:
            return _error(409, "existing-session")
        if len(sessions) + len(starting) >= settings.max_sessions:
            return _error(429, "capacity")

        starting.add(customer)
        try:
            async with (
                aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=15)) as http,
                http.post(
                    settings.sessions_url,
                    json={"deploymentId": settings.deployment_id},
                    headers={"Authorization": f"Bearer {settings.api_key}"},
                    allow_redirects=False,
                ) as resp,
            ):
                status = resp.status
                payload = await resp.json(content_type=None)
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as e:
            logger.error("session start failed: %s", type(e).__name__)
            return _error(502, "unavailable")
        finally:
            starting.discard(customer)

        payload = payload if isinstance(payload, dict) else {}
        if status != 201:
            # code and requestId only; never the response body or headers.
            logger.error(
                "session start failed: HTTP %s %s (requestId %s)",
                status,
                payload.get("code"),
                payload.get("requestId"),
            )
            if payload.get("code") == "concurrency_limit":
                return _error(429, "capacity")
            return _error(502, "unavailable")

        conn = payload.get("connection")
        if not isinstance(conn, dict) or not all(
            isinstance(conn.get(k), str) and conn.get(k)
            for k in ("livekitUrl", "agentToken", "participantToken")
        ):
            logger.error("session start returned no connection (requestId %s)", payload.get("requestId"))
            return _error(502, "unavailable")
        if not conn["livekitUrl"].startswith("wss://"):
            return _error(502, "unavailable")

        logger.info("session %s started for a customer", payload.get("id"))
        task = asyncio.create_task(run_agent(conn["livekitUrl"], conn["agentToken"]))
        sessions[customer] = task
        task.add_done_callback(lambda t: _done(customer, t))
        return web.json_response(
            {"url": conn["livekitUrl"], "token": conn["participantToken"]},
            status=201,
            headers={"Cache-Control": "no-store"},
        )

    def _done(customer: str, task: asyncio.Task[None]) -> None:
        if sessions.get(customer) is task:
            del sessions[customer]
        if not task.cancelled() and task.exception():
            logger.error("agent failed: %s", type(task.exception()).__name__)

    async def health(_request: web.Request) -> web.Response:
        return web.json_response({"ok": True})

    async def stop_agents(_app: web.Application) -> None:
        # Every agent leaves its room on cancel, so no session keeps billing.
        tasks = list(sessions.values())
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)

    app = web.Application(client_max_size=4096)
    app.router.add_post("/sessions", start)
    app.router.add_get("/health", health)
    app.on_shutdown.append(stop_agents)
    return app


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    try:
        config = settings_from_env(dict(os.environ))
    except ValueError as e:
        sys.exit(str(e))
    from agent import run_agent

    web.run_app(
        create_app(config, run_agent),
        host=os.environ.get("ATELIER_AVATAR_WORKER_HOST", "127.0.0.1"),
        port=int(os.environ.get("ATELIER_AVATAR_WORKER_PORT", "8787")),
    )
