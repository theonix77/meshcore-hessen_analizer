package main

import (
	"strings"

	"github.com/theonix77/meshcore-hessen_analizer/backend/internal/future"
)

// preparedServiceConfig exposes only presence/status information. Connection
// targets, credentials and file paths stay in the server environment and are
// never returned to the browser.
type preparedServiceConfig struct {
	MQTTEnabled                bool   `json:"mqtt_enabled"`
	MQTTBrokerConfigured       bool   `json:"mqtt_broker_configured"`
	MQTTTLSConfigured          bool   `json:"mqtt_tls_configured"`
	ObserverEnabled            bool   `json:"observer_enabled"`
	ObserverIdentityConfigured bool   `json:"observer_identity_configured"`
	ManagedVia                 string `json:"managed_via"`
}

func preparedServicesFromEnv(getenv func(string) string) preparedServiceConfig {
	present := func(name string) bool { return strings.TrimSpace(getenv(name)) != "" }
	return preparedServiceConfig{
		MQTTEnabled:                future.MQTTEnabled,
		MQTTBrokerConfigured:       present("ANALYZER_MQTT_BROKER"),
		MQTTTLSConfigured:          present("ANALYZER_MQTT_CA_FILE"),
		ObserverEnabled:            future.ObserverEnabled,
		ObserverIdentityConfigured: present("ANALYZER_OBSERVER_ID"),
		ManagedVia:                 "ssh_environment",
	}
}
