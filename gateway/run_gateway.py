"""Explicit, receive-only Raspberry Pi gateway. No automatic startup/reconnect."""
import argparse
import asyncio
import http.client
import json
import logging
import os
import re
import signal
import ssl
import stat
from urllib.parse import urlsplit

from meshcore.meshcore import MeshCore
from meshcore.events import EventType
from meshcore.serial_cx import SerialConnection
import serial_asyncio_fast

from observer_gateway import GatewayConfig, GatewaySession

_SECRET = re.compile(r"[0-9a-f]{64}")


class GatewayError(Exception):
    pass


def read_token(path):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_mode & 0o077:
            raise GatewayError("Private Token-Datei erforderlich")
        token = stream.read(129).decode("ascii").strip()
    if not _SECRET.fullmatch(token):
        raise GatewayError("Ungültiges Token")
    return token


class GatewayClient:
    def __init__(self, base, token, ca_file=None):
        url = urlsplit(base)
        if (url.scheme != "https" or not url.hostname or url.username
                or url.password or url.query or url.fragment or url.path not in ("", "/")
                or not _SECRET.fullmatch(token)):
            raise GatewayError("HTTPS-Origin und gültiges Token erforderlich")
        self.host, self.port = url.hostname, url.port or 443
        self.context = ssl.create_default_context(cafile=ca_file)
        self.token, self.lease = token, None

    def request(self, operation, body=b"", expected=204):
        headers = {"Authorization": "Bearer " + self.token,
                   "Content-Type": "application/json"}
        if self.lease:
            headers["X-Gateway-Lease"] = self.lease
        conn = http.client.HTTPSConnection(self.host, self.port,
                                           context=self.context, timeout=3)
        try:
            conn.request("POST", "/api/gateway/" + operation, body=body, headers=headers)
            response = conn.getresponse()
            if response.status != expected:
                raise GatewayError("Gateway nicht freigegeben oder Transportfehler")
            data = response.read(2049)
            if len(data) > 2048:
                raise GatewayError("Ungültige Serverantwort")
            return data
        finally:
            conn.close()

    def acquire(self):
        data = json.loads(self.request("lease", expected=200))
        lease = data.get("lease")
        if not isinstance(lease, str) or not _SECRET.fullmatch(lease) or data.get("expires_in") != 30:
            raise GatewayError("Ungültige Sitzung")
        config = GatewayConfig(data["region"], data["observer_id"], enabled=True)
        self.lease = lease
        return config

    def heartbeat(self):
        self.request("heartbeat")

    def deliver(self, payload):
        self.request("observations", payload)

    def release(self):
        if self.lease:
            try:
                self.request("release")
            finally:
                self.lease = None


class ExclusiveSerialConnection(SerialConnection):
    """Pinned SDK lifecycle, with pyserial POSIX exclusive access."""
    async def connect(self, timeout=10.0):
        self._connected_event.clear()
        transport, _ = await serial_asyncio_fast.create_serial_connection(
            asyncio.get_running_loop(), lambda: self.MCSerialClientProtocol(self),
            self.port, baudrate=self.baudrate, exclusive=True)
        try:
            await asyncio.wait_for(self._connected_event.wait(), timeout=timeout)
        except BaseException:
            if self.transport is transport:
                self.transport = None
            transport.close()
            raise
        return self.port


async def run(client, device, baudrate, stop, connection_factory=ExclusiveSerialConnection):
    # No hardware opening until a valid lease is issued by the administrator's server.
    config = await asyncio.to_thread(client.acquire)
    mesh = None
    session = None
    disconnected = None
    queue = asyncio.Queue(maxsize=32)
    try:
        if stop.is_set():
            return
        mesh = MeshCore(connection_factory(device, baudrate), only_error=True,
                        auto_reconnect=False)
        mesh.set_decrypt_channel_logs(False)
        if await mesh.connect() is None:
            raise GatewayError("Companion-Verbindung fehlgeschlagen")
        disconnected = mesh.subscribe(EventType.DISCONNECTED, lambda _: stop.set())
        # Revalidate after hardware handshake; no queued reception prior to this.
        await asyncio.to_thread(client.heartbeat)
        session = GatewaySession(config, lambda _, payload: queue.put_nowait(payload))
        if not session.start(mesh.dispatcher):
            raise GatewayError("SDK-Abonnement fehlgeschlagen")
        loop = asyncio.get_running_loop()
        next_heartbeat = loop.time() + 5
        while not stop.is_set():
            if session.status["state"] != "active":
                raise GatewayError("SDK-Empfang beendet")
            if loop.time() >= next_heartbeat:
                await asyncio.to_thread(client.heartbeat)
                next_heartbeat = loop.time() + 5
            try:
                payload = await asyncio.wait_for(queue.get(), timeout=0.25)
            except asyncio.TimeoutError:
                continue
            if stop.is_set() or session.status["state"] != "active":
                break
            await asyncio.to_thread(client.deliver, payload)
    finally:
        if session:
            session.stop()
        if disconnected:
            disconnected.unsubscribe()
        try:
            if mesh:
                await mesh.disconnect()
        finally:
            try:
                await asyncio.to_thread(client.release)
            except (GatewayError, OSError, http.client.HTTPException):
                pass


async def main_async(args):
    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, stop.set)
    client = GatewayClient(args.origin, read_token(args.token_file), args.ca_file)
    await run(client, args.device, args.baudrate, stop)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", required=True)
    parser.add_argument("--token-file", required=True)
    parser.add_argument("--ca-file")
    parser.add_argument("--device", required=True)
    parser.add_argument("--baudrate", type=int, default=115200, choices=[115200])
    parser.add_argument("--confirm-dedicated-device", action="store_true")
    args = parser.parse_args()
    if not args.confirm_dedicated_device or not args.device.startswith("/dev/serial/by-id/"):
        parser.error("Ausschließlich separat freigegebenes Gerät unter /dev/serial/by-id/ zulässig.")
    if not os.path.islink(args.device) or not stat.S_ISCHR(os.stat(args.device).st_mode):
        parser.error("Dediziertes serielles Gerät nicht gefunden.")
    logging.disable(logging.CRITICAL)
    try:
        asyncio.run(main_async(args))
    except (Exception, KeyboardInterrupt):
        # Do not log errors containing serial data, secrets, URLs or packet content.
        print("Gateway beendet: keine Freigabe, Verbindung oder sichere Zustellung.")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
