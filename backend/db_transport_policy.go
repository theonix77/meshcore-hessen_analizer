package main

import "net"

// Unencrypted MariaDB credentials must never traverse a non-loopback network.
// ANALYZER_CONTAINER_BIND controls the HTTP listener, NOT database security.
func unencryptedDatabaseHostAllowed(host string) bool {
	if host == "localhost" {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}
