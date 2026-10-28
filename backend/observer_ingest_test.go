package main

import (
	"encoding/json"
	"testing"
	"time"
)

func TestTopicIdentity(t *testing.T) {
	region, observer, ok := topicIdentity("meshcore/HE/observer-1/packets", "fallback")
	if !ok || region != "HE" || observer != "observer-1" {
		t.Fatalf("gültiger Topic nicht erkannt: %q %q %v", region, observer, ok)
	}
	if _, _, ok = topicIdentity("foreign/topic", ""); ok {
		t.Fatal("Topic ohne Observer-Kennung akzeptiert")
	}
}

func TestObserverHelpersRejectUntrustedValues(t *testing.T) {
	if value := boundedSignal(json.RawMessage(`999`), -180, 20); value != nil {
		t.Fatal("unplausibler RSSI akzeptiert")
	}
	value := boundedSignal(json.RawMessage(`"-101.5"`), -180, 20)
	if value == nil || *value != -101.5 {
		t.Fatalf("numerischer String nicht erkannt: %v", value)
	}
	old := json.RawMessage(`"2020-01-01T00:00:00Z"`)
	if parsed := reportedTime(old); parsed == nil || parsed.After(time.Now()) {
		t.Fatal("Zeitstempel nicht deterministisch geparst")
	}
}

func TestPacketHeaderMetadataUsesPublicMeshCoreLayout(t *testing.T) {
	packetType, routeType, ok := packetHeaderMetadata([]byte{0x09, 0x00})
	if !ok || packetType != 2 || routeType != 1 {
		t.Fatalf("öffentlicher Header falsch gelesen: type=%d route=%d ok=%v", packetType, routeType, ok)
	}
	if _, _, ok = packetHeaderMetadata([]byte{0x00, 0x00}); ok {
		t.Fatal("Transportpaket ohne Transportcodes akzeptiert")
	}
	if _, _, ok = packetHeaderMetadata([]byte{0x01, 0xc0}); ok {
		t.Fatal("reservierte Hashbreite akzeptiert")
	}
}

func TestObserverIngestStoresMetadataWithoutRawPayload(t *testing.T) {
	db, _ := fixture(t)
	manager := newIntegrationManager(db.db)
	payload := []byte(`{"raw":"0201aabb","origin":"nicht speichern","RSSI":-110,"snr":3.25,"text":"privat","key":"geheim"}`)
	if err := manager.ingestObservation(t.Context(), "meshcore/HE/observer-2/packets", payload, ""); err != nil {
		t.Fatal(err)
	}
	var observer, region string
	var bytes int
	var rssi, snr float64
	if err := db.db.QueryRow("SELECT observer_id,region_code,raw_bytes,rssi,snr FROM observer_observations ORDER BY id DESC LIMIT 1").Scan(&observer, &region, &bytes, &rssi, &snr); err != nil {
		t.Fatal(err)
	}
	if observer != "observer-2" || region != "HE" || bytes != 4 || rssi != -110 || snr != 3.25 {
		t.Fatalf("unerwartete Metadaten: %q %q %d %.2f %.2f", observer, region, bytes, rssi, snr)
	}
	var columns int
	if err := db.db.QueryRow(`SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='observer_observations' AND column_name IN ('raw','payload','text','key')`).Scan(&columns); err != nil || columns != 0 {
		t.Fatalf("sensitive Rohdatenspalte vorhanden: %d %v", columns, err)
	}
	if err := manager.ingestObservation(t.Context(), "meshcore/HE/observer-2/packets", []byte(`{"raw":"not-hex"}`), ""); err == nil {
		t.Fatal("ungültiges Raw-Hex akzeptiert")
	}
}
