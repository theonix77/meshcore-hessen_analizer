package main

import (
	"errors"
	"testing"
)

func TestObserverMQTTAckDecision(t *testing.T) {
	for _, msg := range []string{
		"ungültige Observer-Kennung im MQTT-Topic",
		"ungültiges MQTT-JSON",
		"ungültiges MeshCore-Raw-Hex",
	} {
		if !permanentObserverPayloadError(errors.New(msg)) {
			t.Errorf("permanent poison message would remain unacknowledged: %s",msg)
		}
	}
	for _, err := range []error{nil,errors.New("db: connection reset"),
		errors.New("context deadline exceeded"),errors.New("SQL rollback")} {
		if permanentObserverPayloadError(err) {
			t.Errorf("transient DB failure mistaken for invalid content: %v",err)
		}
	}
}
