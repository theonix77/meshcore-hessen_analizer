import http.server
import json
from pathlib import Path
import ssl
import subprocess
import sys
import tempfile
import threading
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from run_gateway import GatewayClient, GatewayError


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        self.server.calls.append(self.path)
        self.rfile.read(int(self.headers.get("Content-Length", "0")))
        if self.headers.get("Authorization") != "Bearer " + "a" * 64:
            self.send_response(403)
            self.end_headers()
            return
        if self.path.endswith("/lease"):
            body = json.dumps({"lease": "b" * 64, "region": "HE",
                               "observer_id": "test", "expires_in": 30}).encode()
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.headers.get("X-Gateway-Lease") != "b" * 64:
            self.send_response(403)
        elif self.path.endswith("/heartbeat") and self.server.revoke:
            self.send_response(302)
            self.send_header("Location", "/elsewhere")
        else:
            self.send_response(204)
        self.end_headers()


class GatewayTransportTests(unittest.TestCase):
    def test_verified_tls_lease_lifecycle_and_no_redirect(self):
        with tempfile.TemporaryDirectory() as tmp:
            cert, key = str(Path(tmp) / "cert.pem"), str(Path(tmp) / "key.pem")
            subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048",
                            "-nodes", "-days", "1", "-subj", "/CN=localhost",
                            "-addext", "subjectAltName=DNS:localhost",
                            "-keyout", key, "-out", cert], check=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            server = http.server.HTTPServer(("127.0.0.1", 0), Handler)
            server.calls = []
            server.revoke = False
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            context.load_cert_chain(cert, key)
            server.socket = context.wrap_socket(server.socket, server_side=True)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            port = server.server_port
            try:
                with self.assertRaises(ssl.SSLError):
                    GatewayClient(f"https://localhost:{port}", "a" * 64).acquire()
                with self.assertRaises(ssl.SSLError):
                    GatewayClient(f"https://127.0.0.1:{port}", "a" * 64, cert).acquire()
                client = GatewayClient(f"https://localhost:{port}", "a" * 64, cert)
                self.assertEqual(client.acquire().topic, "meshcore/HE/test/packets")
                client.heartbeat()
                client.deliver(b'{"raw":"010002"}')
                client.release()
                self.assertIsNone(client.lease)
                client.acquire()
                server.revoke = True
                with self.assertRaises(GatewayError):
                    client.heartbeat()
                self.assertNotIn("/elsewhere", server.calls)
                self.assertEqual(server.calls.count("/api/gateway/observations"), 1)
            finally:
                server.shutdown()
                server.server_close()
                thread.join()

    def test_rejects_plaintext_and_credentials_in_url(self):
        for url in ("http://localhost", "https://x:y@localhost", "https://localhost/path"):
            with self.assertRaises(GatewayError):
                GatewayClient(url, "a" * 64)
