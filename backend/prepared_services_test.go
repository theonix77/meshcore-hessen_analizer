package main

import "testing"

func TestPreparedServicesStayDisabledAndDoNotExposeValues(t *testing.T) {
	values := map[string]string{
		"ANALYZER_MQTT_BROKER":  "mqtts://broker.example.invalid:8883",
		"ANALYZER_MQTT_CA_FILE": "/private/ca.pem",
		"ANALYZER_OBSERVER_ID":  "hessen-test-observer",
	}
	status := preparedServicesFromEnv(func(name string) string { return values[name] })
	if status.MQTTEnabled || status.ObserverEnabled {
		t.Fatal("prepared services must remain disabled in this release")
	}
	if !status.MQTTBrokerConfigured || !status.MQTTTLSConfigured || !status.ObserverIdentityConfigured {
		t.Fatalf("configured preparation was not detected: %+v", status)
	}
	if status.ManagedVia != "ssh_environment" {
		t.Fatalf("unexpected management channel %q", status.ManagedVia)
	}
}

func TestPreparedServicesReportMissingServerConfiguration(t *testing.T) {
	status := preparedServicesFromEnv(func(string) string { return "  " })
	if status.MQTTBrokerConfigured || status.MQTTTLSConfigured || status.ObserverIdentityConfigured {
		t.Fatalf("empty configuration reported as present: %+v", status)
	}
}
