package main

import "errors"

// A bad topic/JSON/packet is permanently invalid and can be acknowledged to
// avoid poison-message loops. Database/storage errors must NOT be acknowledged
// at QoS 1, so the broker retains the opportunity for redelivery on reconnect.
// Never include raw payloads, SQL details or credentials in public responses.
func permanentObserverPayloadError(err error) bool {
	if err == nil {
		return false
	}
	var invalid invalidObservationError
	if errors.As(err, &invalid) {
		return true
	}
	switch err.Error() {
	case "ungültige Observer-Kennung im MQTT-Topic",
		"ungültiges MQTT-JSON",
		"ungültiges MeshCore-Raw-Hex":
		return true
	default:
		return false
	}
}
