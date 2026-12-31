"""Disabled-by-design adapter for the official MeshCore Python RX event.

There is deliberately no device opening, MQTT connection, configuration reader,
CLI, background service or persistent queue here. Only an explicitly authorized
caller can construct the adapter and provide an isolated delivery callback.
"""
from dataclasses import dataclass
import json
import math
import re
from typing import Callable

from meshcore.events import Event, EventDispatcher, EventType, Subscription

_TOKEN = re.compile(r"[A-Za-z0-9_.:-]+")
_HEX = re.compile(r"[0-9a-fA-F]+")


@dataclass(frozen=True)
class GatewayConfig:
    region: str
    observer_id: str
    enabled: bool = False

    def __post_init__(self):
        if not isinstance(self.enabled, bool):
            raise ValueError("invalid activation state")
        for value, maximum in ((self.region, 32), (self.observer_id, 128)):
            if not isinstance(value, str) or len(value) > maximum or not _TOKEN.fullmatch(value):
                raise ValueError("invalid configured topic identity")

    @property
    def topic(self) -> str:
        return f"meshcore/{self.region}/{self.observer_id}/packets"


def observation_payload(event: Event) -> bytes | None:
    """Map only official RX_LOG_DATA, never decrypted fields, keys or raw_hex
    (which contains the two signal bytes). The Go ingress validates the packet
    structure and persists metadata, not this transient bytestring.
    """
    if not isinstance(event, Event) or event.type is not EventType.RX_LOG_DATA:
        return None
    data = event.payload
    if not isinstance(data, dict):
        return None
    raw = data.get("payload")
    length = data.get("payload_length")
    timestamp = data.get("recv_time")
    if (not isinstance(raw, str) or len(raw) < 6 or len(raw) > 508
            or len(raw) % 2 or not _HEX.fullmatch(raw)
            or type(length) is not int or length != len(raw) // 2
            or type(timestamp) is not int or not 0 < timestamp <= 253402300799):
        return None
    envelope = {"raw": raw.lower(), "timestamp": timestamp}
    for key, low, high in (("rssi", -180, 20), ("snr", -80, 80)):
        value = data.get(key)
        if type(value) not in (int, float) or not low <= value <= high or not math.isfinite(value):
            return None
        envelope[key] = value
    return json.dumps(envelope, separators=(",", ":"), allow_nan=False).encode("utf-8")


class ObserverGateway:
    """Prepared event-to-ingress boundary. No startup or transport implementation.

    The transport callback must be supplied by a future, separately approved
    deployment. Repeated identical events remain separate; no unproven dedup.
    """
    def __init__(self, config: GatewayConfig, deliver: Callable[[str, bytes], None]):
        self.config = config
        self.deliver = deliver

    def on_event(self, event: Event) -> bool:
        if not self.config.enabled:
            return False
        payload = observation_payload(event)
        if payload is None:
            return False
        self.deliver(self.config.topic, payload)
        return True


class GatewaySession:
    """Isolated SDK subscription with explicit lifecycle and fail-closed delivery.

    The caller owns the dispatcher and its device connection. This session
    never starts either, opens no port and does not enqueue or retry payloads.
    Enablement here is only for an isolated authorised caller; the server's
    existing admin-gated broker/observer allowlist remains independently required.
    """
    def __init__(self, config: GatewayConfig, deliver: Callable[[str, bytes], None]):
        self._adapter = ObserverGateway(config, deliver)
        self._subscription: Subscription | None = None
        self._state = "disabled" if not config.enabled else "stopped"
        self._delivered = 0

    @property
    def status(self) -> dict:
        return {"state": self._state, "delivered": self._delivered}

    def start(self, dispatcher: EventDispatcher) -> bool:
        if not self._adapter.config.enabled or self._state == "delivery_error":
            return False
        if self._subscription is not None:
            return False
        if not isinstance(dispatcher, EventDispatcher) or not dispatcher.running:
            return False
        self._subscription = dispatcher.subscribe(EventType.RX_LOG_DATA, self._receive)
        self._state = "active"
        return True

    def stop(self) -> None:
        # Mark inactive first: already copied subscription callbacks cannot deliver.
        if self._state != "delivery_error":
            self._state = "stopped" if self._adapter.config.enabled else "disabled"
        if self._subscription is not None:
            self._subscription.unsubscribe()
            self._subscription = None

    def _receive(self, event: Event) -> None:
        if self._state != "active":
            return
        try:
            if self._adapter.on_event(event):
                self._delivered += 1
        except Exception:
            # Do not log transport exceptions: they may contain credentials,
            # topic or transient packet content. Explicit new session required.
            self._state = "delivery_error"
            self.stop()
