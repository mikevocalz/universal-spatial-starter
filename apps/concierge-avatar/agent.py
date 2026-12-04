"""One concierge video session: joins the Synthesia-hosted room and speaks through the avatar.

Adapted from synthesia-ai/interactive-avatar-quickstarts (hosted-room), with Gemini Live.
"""

import asyncio
import logging
from collections.abc import Callable

from livekit import rtc
from livekit.agents import Agent, AgentSession, room_io, utils
from livekit.agents.types import ATTRIBUTE_PUBLISH_ON_BEHALF
from livekit.agents.voice.avatar import DataStreamAudioOutput
from livekit.plugins import google

logger = logging.getLogger("concierge-avatar.agent")

INSTRUCTIONS = (
    "You are the Atelier AI concierge, shown to the customer as a video avatar. You are AI, not an "
    "Atelier advisor; say so if asked. Keep replies to one or two short sentences. Reply in the "
    "language the customer speaks and switch when they switch. You cannot see the catalogue, stock, "
    "prices, orders or bookings, so never invent them: offer to connect the customer with an advisor "
    "through the Inbox instead. Never ask for payment card details."
)
GREETING = "Greet the customer in one short sentence, say you are Atelier's AI concierge, and ask how you can help."
VOICE = "Charon"  # a Gemini Live voice that suits the avatar (Kenji)

JOIN_TIMEOUT = 60  # seconds; matches the session's joinBy window


async def run_agent(livekit_url: str, agent_token: str) -> None:
    room = rtc.Room()
    await room.connect(livekit_url, agent_token)  # billing starts when the agent joins
    try:
        avatar, user = await asyncio.wait_for(
            asyncio.gather(_participant(room, _is_avatar(room)), _participant(room, _is_user)),
            JOIN_TIMEOUT,
        )
        logger.info("avatar %s and user %s joined", avatar.identity, user.identity)
        ended = asyncio.Event()

        def on_left(p: rtc.RemoteParticipant) -> None:
            if p.identity == user.identity:  # any reason, including a crashed tab
                ended.set()

        room.on("participant_disconnected", on_left)
        room.on("disconnected", lambda *_: ended.set())  # session ended
        if user.identity not in room.remote_participants:  # left before the avatar arrived
            ended.set()

        async with utils.http_context.open():  # plugins need an HTTP session outside a worker
            session = AgentSession(llm=google.realtime.RealtimeModel(voice=VOICE))
            # The avatar takes speech over a data stream, not a published track.
            session.output.audio = DataStreamAudioOutput(
                room,
                destination_identity=avatar.identity,
                wait_remote_track=rtc.TrackKind.KIND_VIDEO,
            )
            session.on("close", lambda _: ended.set())
            try:
                await session.start(
                    agent=Agent(instructions=INSTRUCTIONS),
                    room=room,
                    room_options=room_io.RoomOptions(participant_identity=user.identity),
                    record=False,
                )
                session.generate_reply(instructions=GREETING)
                await ended.wait()
            finally:
                await session.aclose()
    except asyncio.TimeoutError:
        logger.warning("avatar or user didn't join in time; leaving")
    finally:
        await room.disconnect()  # leaving ends billing
        logger.info("agent left the room")


def _is_avatar(room: rtc.Room) -> Callable[[rtc.RemoteParticipant], bool]:
    # The avatar publishes on behalf of this agent.
    me = room.local_participant.identity
    return lambda p: p.attributes.get(ATTRIBUTE_PUBLISH_ON_BEHALF) == me


def _is_user(p: rtc.RemoteParticipant) -> bool:
    return p.kind == rtc.ParticipantKind.PARTICIPANT_KIND_STANDARD


async def _participant(
    room: rtc.Room, match: Callable[[rtc.RemoteParticipant], bool]
) -> rtc.RemoteParticipant:
    """First remote participant matching `match`, including ones already in the room."""
    found: asyncio.Future[rtc.RemoteParticipant] = asyncio.get_running_loop().create_future()

    def check(p: rtc.RemoteParticipant) -> None:
        if not found.done() and match(p):
            found.set_result(p)

    def on_attributes(_changed: dict, p: rtc.RemoteParticipant) -> None:
        check(p)

    room.on("participant_connected", check)
    room.on("participant_attributes_changed", on_attributes)
    try:
        for p in room.remote_participants.values():
            check(p)
        return await found
    finally:
        room.off("participant_connected", check)
        room.off("participant_attributes_changed", on_attributes)
