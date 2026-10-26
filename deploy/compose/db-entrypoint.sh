#!/bin/sh
set -eu
# The official MariaDB entrypoint starts as root and drops to mysql.
# Copy private server keys to a mysql-owned, mode-0700 runtime directory.
# Never mount the development CA signing key into a container.
install -d -o mysql -g mysql -m 0700 /run/meshcore-db-tls
for file in ca.crt server.crt server.key; do
  if [ ! -s "/run/meshcore-tls-source/$file" ]; then
    echo "TLS-Datei $file fehlt: zuerst deploy/compose/generate-tls.sh ausführen" >&2
    exit 1
  fi
  install -o mysql -g mysql -m 0600 "/run/meshcore-tls-source/$file" "/run/meshcore-db-tls/$file"
done
exec /usr/local/bin/docker-entrypoint.sh "$@"
