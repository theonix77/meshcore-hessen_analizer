#!/usr/bin/env bash
# Isolated test of official CRS/ModSecurity Apache reverse proxy.
set -euo pipefail
if [[ "${GITHUB_ACTIONS:-}" != true ]]; then
  echo "Only execute on a disposable GitHub runner" >&2; exit 1
fi
network="analyzer-waf-${GITHUB_RUN_ID}"
fixture="analyzer-waf-fixture-${GITHUB_RUN_ID}"
waf="analyzer-waf-${GITHUB_RUN_ID}"
cleanup() { docker rm -f "$waf" "$fixture" >/dev/null 2>&1 || true; docker network rm "$network" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker network create "$network"
docker run -d --name "$fixture" --network "$network" python:3.12-alpine python -u -c '
from http.server import BaseHTTPRequestHandler, HTTPServer
class Handler(BaseHTTPRequestHandler):
    def handle_request(self):
        if self.headers.get("Content-Length"):
            self.rfile.read(int(self.headers["Content-Length"]))
        self.send_response(200)
        self.send_header("Content-Type","application/json")
        self.end_headers()
        self.wfile.write(b"{\"status\":\"ok\"}")
    do_GET=do_POST=do_PUT=do_PATCH=handle_request
HTTPServer(("0.0.0.0",8000),Handler).serve_forever()
' >/dev/null
image="owasp/modsecurity-crs@sha256:4f88b8c5c7e79c1d8374beb3bcc8f0fe35dbf6668fa2444ccc4585bf4c30484d"
docker pull "$image"
docker image inspect "$image" --format='WAF_IMAGE {{index .RepoDigests 0}}'
docker run -d --name "$waf" --network "$network" -p 127.0.0.1:18084:8080 \
  -e BACKEND="http://$fixture:8000" \
  -e MODSEC_RULE_ENGINE=On -e BLOCKING_PARANOIA=1 \
  -e MODSEC_AUDIT_LOG_PARTS=AZ -e MODSEC_AUDIT_ENGINE=RelevantOnly \
  -e ALLOWED_METHODS="GET HEAD POST OPTIONS PUT" \
  -e PROXY_ERROR_OVERRIDE=off "$image" >/dev/null
for attempt in $(seq 1 60); do
  if curl --silent --fail --max-time 2 http://127.0.0.1:18084/api/health >/dev/null; then break; fi
  sleep 1
done
# Benign REST traffic must reach the fixture. The same unsupported method
# reaches its fixture directly but is rejected by the WAF allowlist.
curl --fail --silent http://127.0.0.1:18084/api/health | grep -q '"status":"ok"'
curl --fail --silent -X PUT -H 'Content-Type: application/json' --data '{"enabled":false}' http://127.0.0.1:18084/api/admin/config/integrations | grep -q '"status":"ok"'
docker exec "$fixture" python -c "import urllib.request; assert urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8000/api/health',method='PATCH')).status==200"
code=$(curl --silent --output /dev/null --write-out '%{http_code}' -X PATCH http://127.0.0.1:18084/api/health)
test "$code" = 403
echo "WAF: GET/PUT permitted; unsupported PATCH blocked with HTTP 403."
