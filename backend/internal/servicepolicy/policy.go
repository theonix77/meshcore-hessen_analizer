// Package servicepolicy validates admin-managed MQTT and Observer settings.
// It owns no connections, passwords, listeners, database state or feature flags.
// Copyright (c) MeshCore Hessen Analyzer contributors. MIT license (repository).
package servicepolicy

import (
	"errors"
	"net"
	"net/url"
	"regexp"
	"strconv"
	"strings"
)

const defaultTLSPort = "8883"

var observerIDPattern = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`)
var windowsAbsolutePath = regexp.MustCompile(`^[A-Za-z]:[\\/]`)

// BrokerEndpoint accepts only mqtts://, with no credentials, path, query or
// fragment. It returns the canonical host:port endpoint; never pass passwords
// as part of this URL. Authentication must be stored separately and encrypted.
func BrokerEndpoint(raw string) (string, error) {
	if raw == "" || len(raw) > 512 || strings.TrimSpace(raw) != raw ||
		strings.ContainsAny(raw, "\\\n\x00") {
		return "", errors.New("MQTT-Brokeradresse ungültig")
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "mqtts" || u.Opaque != "" ||
		u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" ||
		u.Path != "" || u.RawPath != "" || u.Host == "" {
		return "", errors.New("MQTT benötigt eine reine mqtts://-Adresse ohne Zugangsdaten oder URL-Zusätze")
	}
	host := u.Hostname()
	if host == "" || strings.Contains(host, "%") || strings.HasSuffix(u.Host, ":") ||
		!validHostname(host) {
		return "", errors.New("MQTT-Brokerhost ungültig")
	}
	port := u.Port()
	if port == "" {
		port = defaultTLSPort
	} else {
		n, err := strconv.Atoi(port)
		if err != nil || n < 1 || n > 65535 {
			return "", errors.New("MQTT-Brokerport muss zwischen 1 und 65535 liegen")
		}
		port = strconv.Itoa(n)
	}
	return "mqtts://" + net.JoinHostPort(strings.ToLower(host), port), nil
}

func validHostname(host string) bool {
	if net.ParseIP(host) != nil {
		return true
	}
	if len(host) > 253 || strings.HasSuffix(host, ".") {
		return false
	}
	for _, label := range strings.Split(host, ".") {
		if label == "" || len(label) > 63 || label[0] == '-' || label[len(label)-1] == '-' {
			return false
		}
		for _, r := range label {
			if !((r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') ||
				(r >= '0' && r <= '9') || r == '-') {
				return false
			}
		}
	}
	return true
}

// ObserverID limits identifiers used in routing, audit and MQTT topic prefixes
// to a portable and non-injectable character set.
func ObserverID(raw string) error {
	if !observerIDPattern.MatchString(raw) {
		return errors.New("Observer-Kennung muss 1–64 Zeichen aus Buchstaben, Ziffern, Punkt, Unterstrich oder Bindestrich enthalten")
	}
	return nil
}

// CertificatePath validates an optional explicit CA file path. System trust
// roots may be used when empty; the TLS client must still verify certificates.
func CertificatePath(path string) error {
	if path == "" {
		return nil
	}
	if len(path) > 1024 || strings.TrimSpace(path) != path ||
		strings.ContainsAny(path, "\r\n\x00") ||
		!(strings.HasPrefix(path, "/") || windowsAbsolutePath.MatchString(path)) {
		return errors.New("MQTT-CA-Datei benötigt einen absoluten lokalen Pfad")
	}
	for _, part := range strings.FieldsFunc(path, func(r rune) bool { return r == '/' || r == '\\' }) {
		if part == "." || part == ".." {
			return errors.New("MQTT-CA-Dateipfad darf keine relativen Komponenten enthalten")
		}
	}
	return nil
}

// Credentials validates an optional username/password pair without logging or
// returning either secret. The broker URL itself must not contain credentials.
func Credentials(username, password string) error {
	if (username == "") != (password == "") || len(username) > 128 ||
		len(password) > 2048 || strings.ContainsAny(username, "\r\n\x00") ||
		strings.ContainsAny(password, "\r\n\x00") {
		return errors.New("MQTT-Zugangsdaten unvollständig oder ungültig")
	}
	return nil
}

// Activation is a pure consistency check, NOT a command to connect or start
// an Observer. The authenticated admin API still needs step-up, audit, DB
// encryption, and explicit runtime lifecycle management.
func Activation(mqttRequested, observerRequested bool, broker, observer string) error {
	if broker != "" {
		if _, err := BrokerEndpoint(broker); err != nil {
			return err
		}
	}
	if observer != "" {
		if err := ObserverID(observer); err != nil {
			return err
		}
	}
	if observerRequested && !mqttRequested {
		return errors.New("Observer benötigt einen ausdrücklich aktivierten MQTT-Dienst")
	}
	if mqttRequested && broker == "" {
		return errors.New("Aktivierter MQTT-Dienst benötigt eine TLS-Brokeradresse")
	}
	if observerRequested && observer == "" {
		return errors.New("Aktivierter Observer benötigt eine Kennung")
	}
	return nil
}
