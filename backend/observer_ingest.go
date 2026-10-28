package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Only reception metadata shared by common meshcore MQTT publishers is
// accepted. Plaintext, keys, coordinates and unknown JSON fields are discarded.
type observerEnvelope struct {
	Raw       string          `json:"raw"`
	RSSI      json.RawMessage `json:"rssi"`
	RSSIUpper json.RawMessage `json:"RSSI"`
	SNR       json.RawMessage `json:"snr"`
	SNRUpper  json.RawMessage `json:"SNR"`
	Timestamp json.RawMessage `json:"timestamp"`
	RXTime    json.RawMessage `json:"rx_time"`
}

type observerObservation struct {
	ID          uint64   `json:"id"`
	ObserverID  string   `json:"observer_id"`
	Region      string   `json:"region"`
	ReceivedAt  string   `json:"received_at"`
	ReportedAt  string   `json:"reported_at,omitempty"`
	Fingerprint string   `json:"packet_fingerprint"`
	PacketType  *uint8   `json:"packet_type,omitempty"`
	RouteType   *uint8   `json:"route_type,omitempty"`
	RSSI        *float64 `json:"rssi,omitempty"`
	SNR         *float64 `json:"snr,omitempty"`
	RawBytes    int      `json:"raw_bytes"`
	SeenBy      int      `json:"seen_by"`
}

func boundedSignal(raw json.RawMessage, minimum, maximum float64) *float64 {
	if len(raw) == 0 {
		return nil
	}
	var value float64
	if json.Unmarshal(raw, &value) != nil {
		var text string
		if json.Unmarshal(raw, &text) != nil {
			return nil
		}
		parsed, err := strconv.ParseFloat(text, 64)
		if err != nil {
			return nil
		}
		value = parsed
	}
	if math.IsNaN(value) || math.IsInf(value, 0) || value < minimum || value > maximum {
		return nil
	}
	return &value
}

func reportedTime(values ...json.RawMessage) *time.Time {
	for _, raw := range values {
		var text string
		if json.Unmarshal(raw, &text) == nil {
			if parsed, err := time.Parse(time.RFC3339Nano, text); err == nil {
				value := parsed.UTC()
				return &value
			}
			if seconds, err := strconv.ParseInt(text, 10, 64); err == nil {
				value := time.Unix(seconds, 0).UTC()
				return &value
			}
		}
		var seconds int64
		if json.Unmarshal(raw, &seconds) == nil {
			value := time.Unix(seconds, 0).UTC()
			return &value
		}
	}
	return nil
}

func topicIdentity(topic, fallback string) (region, observer string, ok bool) {
	if len(topic) == 0 || len(topic) > 512 {
		return "", "", false
	}
	parts := strings.Split(topic, "/")
	if len(parts) >= 4 && parts[0] == "meshcore" && parts[3] == "packets" {
		region, observer = strings.TrimSpace(parts[1]), strings.TrimSpace(parts[2])
	} else {
		observer = strings.TrimSpace(fallback)
	}
	if observer == "" || len(observer) > 128 || len(region) > 32 {
		return "", "", false
	}
	for _, value := range []string{region, observer} {
		if strings.ContainsAny(value, "\x00\r\n\t") {
			return "", "", false
		}
	}
	return region, observer, true
}

// Adapted from meshcore.js Packet.fromBytes at commit
// 26193c059fcd1d0524f1ad5b19fd88287ecc5c61 (MIT, Liam Cottle).
// Only the public header and path bounds are inspected; payload bytes are not
// returned or persisted.
func packetHeaderMetadata(raw []byte) (packetType, routeType uint8, ok bool) {
	if len(raw) < 2 || len(raw) > 254 {
		return 0, 0, false
	}
	header := raw[0]
	routeType = header & 0x03
	packetType = (header >> 2) & 0x0f
	pathHeader := 1
	if routeType == 0 || routeType == 3 {
		pathHeader += 4
	}
	if pathHeader >= len(raw) {
		return 0, 0, false
	}
	pathLength := raw[pathHeader]
	hashSize := int(pathLength>>6) + 1
	pathBytes := hashSize * int(pathLength&0x3f)
	payloadOffset := pathHeader + 1 + pathBytes
	if hashSize == 4 || pathBytes > 64 || payloadOffset > len(raw) || len(raw)-payloadOffset > 184 {
		return 0, 0, false
	}
	return packetType, routeType, true
}

func (m *integrationManager) ingestObservation(ctx context.Context, topic string, payload []byte, fallbackObserver string) error {
	region, observer, ok := topicIdentity(topic, fallbackObserver)
	if !ok {
		return errors.New("ungültige Observer-Kennung im MQTT-Topic")
	}
	var envelope observerEnvelope
	if err := json.Unmarshal(payload, &envelope); err != nil {
		return errors.New("ungültiges MQTT-JSON")
	}
	decoded, err := hex.DecodeString(strings.TrimSpace(envelope.Raw))
	packetType, routeType, validPacket := packetHeaderMetadata(decoded)
	if err != nil || !validPacket {
		return errors.New("ungültiges MeshCore-Raw-Hex")
	}
	fingerprint := sha256.Sum256(decoded)
	rssi := boundedSignal(envelope.RSSI, -180, 20)
	if rssi == nil {
		rssi = boundedSignal(envelope.RSSIUpper, -180, 20)
	}
	snr := boundedSignal(envelope.SNR, -80, 80)
	if snr == nil {
		snr = boundedSignal(envelope.SNRUpper, -80, 80)
	}
	reported := reportedTime(envelope.Timestamp, envelope.RXTime)
	if reported != nil && (reported.After(time.Now().Add(10*time.Minute)) || reported.Before(time.Now().AddDate(-1, 0, 0))) {
		reported = nil
	}
	_, err = m.db.ExecContext(ctx, `INSERT INTO observer_observations
 (observer_id,region_code,topic,received_at,reported_at,packet_fingerprint,packet_type,route_type,rssi,snr,raw_bytes)
 VALUES(?,?,?,UTC_TIMESTAMP(6),?,?,?,?,?,?,?)`, observer, region, topic, reported, fingerprint[:], packetType, routeType, rssi, snr, len(decoded))
	return err
}

func (s *server) observerAnalytics(w http.ResponseWriter, r *http.Request, _ adminSession) {
	rows, err := s.adminDB().QueryContext(r.Context(), `SELECT o.id,o.observer_id,o.region_code,o.received_at,o.reported_at,
 HEX(o.packet_fingerprint),o.packet_type,o.route_type,o.rssi,o.snr,o.raw_bytes,
 (SELECT COUNT(DISTINCT x.observer_id) FROM observer_observations x WHERE x.packet_fingerprint=o.packet_fingerprint AND x.received_at BETWEEN DATE_SUB(o.received_at,INTERVAL 30 SECOND) AND DATE_ADD(o.received_at,INTERVAL 30 SECOND))
 FROM observer_observations o ORDER BY o.received_at DESC LIMIT 200`)
	if err != nil {
		http.Error(w, "Observer-Auswertung nicht verfügbar", 503)
		return
	}
	defer rows.Close()
	items := make([]observerObservation, 0)
	for rows.Next() {
		var item observerObservation
		var received time.Time
		var reported sql.NullTime
		var packetType, routeType sql.NullInt64
		var rssi, snr sql.NullFloat64
		if err = rows.Scan(&item.ID, &item.ObserverID, &item.Region, &received, &reported, &item.Fingerprint, &packetType, &routeType, &rssi, &snr, &item.RawBytes, &item.SeenBy); err != nil {
			http.Error(w, "Observer-Auswertung nicht verfügbar", 503)
			return
		}
		item.ReceivedAt = received.UTC().Format(time.RFC3339Nano)
		if reported.Valid {
			item.ReportedAt = reported.Time.UTC().Format(time.RFC3339Nano)
		}
		if packetType.Valid && packetType.Int64 <= 255 {
			value := uint8(packetType.Int64)
			item.PacketType = &value
		}
		if routeType.Valid && routeType.Int64 <= 255 {
			value := uint8(routeType.Int64)
			item.RouteType = &value
		}
		if rssi.Valid {
			item.RSSI = &rssi.Float64
		}
		if snr.Valid {
			item.SNR = &snr.Float64
		}
		item.Fingerprint = strings.ToLower(item.Fingerprint[:16])
		items = append(items, item)
	}
	if rows.Err() != nil {
		http.Error(w, "Observer-Auswertung nicht verfügbar", 503)
		return
	}
	writeJSON(w, map[string]any{"observations": items, "retention_days": 30, "limit": 200})
}
