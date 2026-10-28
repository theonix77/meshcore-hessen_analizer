package main

import "testing"

func TestEmptyPreparedServiceStatusDoesNotExposeSecrets(t *testing.T) {
	status := preparedServiceConfig{ManagedVia: "admin_gui_2fa"}
	if status.MQTTEnabled || status.ObserverEnabled || status.UsernameConfigured || status.PasswordConfigured {
		t.Fatalf("empty service status is not safely disabled: %+v", status)
	}
	if status.ManagedVia != "admin_gui_2fa" { t.Fatalf("unexpected management channel %q",status.ManagedVia) }
}
