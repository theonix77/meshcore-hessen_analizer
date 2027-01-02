import json
from pathlib import Path
import unittest
from unittest.mock import patch

from meshcore.events import Event, EventDispatcher, EventType
from meshcore.packets import PacketType
from meshcore.reader import MessageReader
from gateway.observer_gateway import GatewayConfig, GatewaySession, ObserverGateway, observation_payload

FIXTURE = Path(__file__).resolve().parents[2] / "fixtures" / "gateway" / "rx_observation.json"


class CaptureDispatcher:
    def __init__(self):
        self.events = []

    async def dispatch(self, event):
        self.events.append(event)


class GatewayTest(unittest.IsolatedAsyncioTestCase):
    async def test_real_sdk_reader_to_existing_ingest_contract(self):
        dispatch = CaptureDispatcher()
        reader = MessageReader(dispatch)
        reader.decrypt_channels = False
        fixture = json.loads(FIXTURE.read_text())
        # Official LOG_DATA response: signed quarter-dB SNR, signed RSSI, then packet.
        with patch("meshcore.reader.time.time", return_value=fixture["envelope"]["timestamp"]):
            await reader.handle_rx(bytearray([PacketType.LOG_DATA.value, 13, 146, 2, 1, 170, 187]))
        self.assertEqual(len(dispatch.events), 1)
        self.assertIs(dispatch.events[0].type, EventType.RX_LOG_DATA)
        out = []
        gateway = ObserverGateway(GatewayConfig("HE", "gateway-fixture", True),
                                 lambda topic, payload: out.append((topic, json.loads(payload))))
        self.assertTrue(gateway.on_event(dispatch.events[0]))
        self.assertEqual(out, [(fixture["topic"], fixture["envelope"])])

    async def test_disabled_and_private_data_excluded(self):
        envelope = {"payload": "0201aabb", "payload_length": 4, "recv_time": 1767268800,
                    "rssi": -110, "snr": 3.25, "message": "private", "channel_secret": "secret",
                    "raw_hex": "0d920201aabb", "observer_id": "untrusted"}
        event = Event(EventType.RX_LOG_DATA, envelope)
        received = []
        gateway = ObserverGateway(GatewayConfig("HE", "gateway-fixture"),
                                 lambda *arg: received.append(arg))
        self.assertFalse(gateway.on_event(event))
        self.assertEqual(received, [])
        self.assertEqual(set(json.loads(observation_payload(event))), {"raw", "timestamp", "rssi", "snr"})
        self.assertIsNone(observation_payload(Event(EventType.CHANNEL_MSG_RECV, envelope)))
        for updates in ({"payload": "xx"}, {"payload_length": 99}, {"rssi": float("nan")},
                        {"recv_time": True}, {"snr": "3.25"}):
            self.assertIsNone(observation_payload(Event(EventType.RX_LOG_DATA, {**envelope, **updates})))
        with self.assertRaises(ValueError):
            GatewayConfig("HE", "observer/+")


class GatewayLifecycleTest(unittest.IsolatedAsyncioTestCase):
    async def test_real_dispatcher_start_stop_and_failure(self):
        dispatcher = EventDispatcher()
        sent = []
        disabled = GatewaySession(GatewayConfig("HE", "gateway-fixture"),
                                  lambda *args: sent.append(args))
        session = GatewaySession(GatewayConfig("HE", "gateway-fixture", True),
                                 lambda *args: sent.append(args))
        self.assertFalse(session.start(dispatcher))
        await dispatcher.start()
        try:
            self.assertFalse(disabled.start(dispatcher))
            self.assertEqual(len(dispatcher.subscriptions), 0)
            self.assertTrue(session.start(dispatcher))
            self.assertFalse(session.start(dispatcher))
            self.assertEqual(len(dispatcher.subscriptions), 1)
            reader = MessageReader(dispatcher)
            reader.decrypt_channels = False
            await reader.handle_rx(bytearray([PacketType.LOG_DATA.value, 13, 146, 2, 1, 170, 187]))
            await dispatcher.queue.join()
            self.assertEqual(session.status, {"state": "active", "delivered": 1})
            self.assertEqual(len(sent), 1)
            session.stop()
            self.assertEqual(len(dispatcher.subscriptions), 0)
            await reader.handle_rx(bytearray([PacketType.LOG_DATA.value, 13, 146, 2, 1, 170, 187]))
            await dispatcher.queue.join()
            self.assertEqual(len(sent), 1)
            self.assertTrue(session.start(dispatcher))
            session.stop()

            def fail(*args):
                raise RuntimeError("sensitive transport error")
            failing = GatewaySession(GatewayConfig("HE", "gateway-fixture", True), fail)
            self.assertTrue(failing.start(dispatcher))
            await reader.handle_rx(bytearray([PacketType.LOG_DATA.value, 13, 146, 2, 1, 170, 187]))
            await dispatcher.queue.join()
            self.assertEqual(failing.status, {"state": "delivery_error", "delivered": 0})
            self.assertEqual(len(dispatcher.subscriptions), 0)
            self.assertFalse(failing.start(dispatcher))
        finally:
            await dispatcher.stop()


class LppParityTest(unittest.TestCase):
    def test_official_sdk_load_and_unsigned_illumination(self):
        from cayennelpp import LppFrame, LppData
        from meshcore.lpp_json_encoder import lpp_json_encoder
        cases = json.loads(FIXTURE.with_name("lpp_parity.json").read_text())
        for case in cases:
            with self.subTest(case=case):
                data = LppData.from_bytes(bytes.fromhex(case["hex"]))
                result = json.loads(json.dumps(LppFrame([data]), default=lpp_json_encoder))
                self.assertEqual(result[0]["channel"], 1)
                self.assertEqual(result[0]["type"], case["sdkType"])
                self.assertAlmostEqual(result[0]["value"], case["value"], places=6)


if __name__ == "__main__":
    unittest.main()
