"""Worker tests against a local fake of Synthesia's POST /sessions (no provider is contacted).

Run: python -m unittest test_worker.py
"""

import asyncio
import unittest

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

from worker import Settings, create_app, settings_from_env

SECRET = "s" * 40
AUTH = {"Authorization": f"Bearer {SECRET}"}


class FakeSynthesia:
    def __init__(self) -> None:
        self.requests: list[tuple[dict, str]] = []
        self.status = 201
        self.body: dict = {}

    async def handle(self, request: web.Request) -> web.Response:
        self.requests.append((await request.json(), request.headers.get("Authorization", "")))
        n = len(self.requests)
        body = self.body or {
            "id": f"session-{n}",
            "connection": {
                "livekitUrl": "wss://room.example.test",
                "agentToken": f"agent-{n}",
                "participantToken": f"participant-{n}",
                "joinBy": "2026-12-04T00:01:00Z",
            },
        }
        return web.json_response(body, status=self.status)


class WorkerTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.fake = FakeSynthesia()
        upstream = web.Application()
        upstream.router.add_post("/sessions", self.fake.handle)
        self.upstream = TestServer(upstream)
        await self.upstream.start_server()
        self.agents: list[tuple[str, str]] = []
        self.release = asyncio.Event()

        async def run_agent(url: str, token: str) -> None:
            self.agents.append((url, token))
            await self.release.wait()

        settings = Settings(
            api_key="synthesia-test-key",
            deployment_id="dep_test",
            secret=SECRET,
            max_sessions=2,
            sessions_url=str(self.upstream.make_url("/sessions")),
        )
        self.client = TestClient(TestServer(create_app(settings, run_agent)))
        await self.client.start_server()

    async def asyncTearDown(self) -> None:
        self.release.set()
        await self.client.close()
        await self.upstream.close()

    async def start(self, customer: object, headers: dict | None = None):
        return await self.client.post("/sessions", json={"customer": customer}, headers=AUTH if headers is None else headers)

    async def test_refuses_without_the_shared_secret(self) -> None:
        for headers in ({}, {"Authorization": "Bearer wrong"}, {"Authorization": SECRET}):
            self.assertEqual((await self.start("1", headers)).status, 401)
        self.assertEqual(self.fake.requests, [])

    async def test_refuses_invalid_customer_ids(self) -> None:
        for customer in (None, 7, "", "0", "abc", "1" * 11, "1; drop"):
            self.assertEqual((await self.start(customer)).status, 400)
        self.assertEqual(self.fake.requests, [])

    async def test_starts_session_and_keeps_the_agent_token_server_side(self) -> None:
        resp = await self.start("42")
        self.assertEqual(resp.status, 201)
        self.assertEqual(await resp.json(), {"url": "wss://room.example.test", "token": "participant-1"})
        self.assertEqual(self.fake.requests, [({"deploymentId": "dep_test"}, "Bearer synthesia-test-key")])
        await asyncio.sleep(0)
        self.assertEqual(self.agents, [("wss://room.example.test", "agent-1")])

    async def test_one_session_per_customer_and_a_global_cap(self) -> None:
        self.assertEqual((await self.start("1")).status, 201)
        self.assertEqual((await self.start("1")).status, 409)
        self.assertEqual((await self.start("2")).status, 201)
        resp = await self.start("3")
        self.assertEqual(resp.status, 429)
        self.assertEqual(await resp.json(), {"error": "capacity"})
        self.assertEqual(len(self.fake.requests), 2)
        # When the agents leave, the slots free up.
        self.release.set()
        await asyncio.sleep(0.05)
        self.assertEqual((await self.start("3")).status, 201)

    async def test_provider_errors_are_not_passed_through(self) -> None:
        self.fake.status = 402
        self.fake.body = {"code": "quota_exceeded", "detail": "private detail", "requestId": "r1"}
        resp = await self.start("1")
        self.assertEqual(resp.status, 502)
        self.assertEqual(await resp.json(), {"error": "unavailable"})
        self.fake.status = 429
        self.fake.body = {"code": "concurrency_limit", "requestId": "r2"}
        self.assertEqual((await self.start("1")).status, 429)
        self.assertEqual(self.agents, [])

    async def test_rejects_a_non_tls_room_url(self) -> None:
        self.fake.body = {"id": "x", "connection": {"livekitUrl": "ws://plain", "agentToken": "a", "participantToken": "p"}}
        self.assertEqual((await self.start("1")).status, 502)
        self.assertEqual(self.agents, [])


class SettingsTest(unittest.TestCase):
    def test_requires_every_secret_and_a_bounded_cap(self) -> None:
        env = {
            "SYNTHESIA_API_KEY": "k",
            "SYNTHESIA_DEPLOYMENT_ID": "dep_4e06a6fa-4e76",
            "GOOGLE_API_KEY": "g",
            "ATELIER_AVATAR_WORKER_SECRET": SECRET,
        }
        self.assertEqual(settings_from_env(env).max_sessions, 2)
        for broken in (
            {**env, "GOOGLE_API_KEY": ""},
            {**env, "ATELIER_AVATAR_WORKER_SECRET": "short"},
            {**env, "SYNTHESIA_DEPLOYMENT_ID": "not-a-deployment"},
            {**env, "ATELIER_AVATAR_MAX_SESSIONS": "0"},
            {**env, "ATELIER_AVATAR_MAX_SESSIONS": "50"},
        ):
            with self.assertRaises(ValueError):
                settings_from_env(broken)


if __name__ == "__main__":
    unittest.main()
