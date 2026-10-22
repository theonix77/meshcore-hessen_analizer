#!/usr/bin/env bash
set -euo pipefail
# Locally generated test CA only. Never use these keys on KeyHelp or in production.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DIR="$ROOT/.local-compose-tls"
umask 077
mkdir -p -m 0700 "$DIR"
if [[ -e "$DIR/ca.key" || -e "$DIR/ca.crt" || -e "$DIR/server.key" || -e "$DIR/server.crt" ]]; then
  echo "Vorhandene Zertifikate werden nicht überschrieben. Rotation: Compose stoppen, alte Dateien sicher archivieren und gezielt erneuern." >&2
  exit 1
fi
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out "$DIR/ca.key"
openssl req -new -x509 -sha256 -days 30 -key "$DIR/ca.key" -out "$DIR/ca.crt" \
  -subj "/CN=MeshCore Hessen local Compose CA" \
  -addext "basicConstraints=critical,CA:TRUE" \
  -addext "keyUsage=critical,keyCertSign,cRLSign"
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out "$DIR/server.key"
openssl req -new -sha256 -key "$DIR/server.key" -out "$DIR/server.csr" -subj "/CN=db"
cat > "$DIR/server.ext" <<'EXT'
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:db
EXT
openssl x509 -req -sha256 -days 30 -in "$DIR/server.csr" \
  -CA "$DIR/ca.crt" -CAkey "$DIR/ca.key" -CAcreateserial \
  -out "$DIR/server.crt" -extfile "$DIR/server.ext"
rm -f "$DIR/server.csr" "$DIR/server.ext" "$DIR/ca.srl"
chmod 0600 "$DIR/ca.key" "$DIR/server.key"
chmod 0644 "$DIR/ca.crt" "$DIR/server.crt"
openssl verify -CAfile "$DIR/ca.crt" -verify_hostname db "$DIR/server.crt"
echo "Lokale CA erstellt; nur die .crt-Datei wird dem Backend anvertraut. Alle Dateien liegen außerhalb von Git."
