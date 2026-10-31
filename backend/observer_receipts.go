package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Individual reception evidence for one stored packet, correlated on the
// full SHA-256 fingerprint AND a bounded server-receipt-time window. No raw
// frames, payload, MQTT topic, channel keys, GPS or message text are returned.
// This is independent MIT implementation; no CoreScope/Beacon/Health Check
// source code is copied into this project.
type observerReceipt struct {
	ID         uint64   `json:"id"`
	ObserverID string   `json:"observer_id"`
	Region     string   `json:"region"`
	ReceivedAt string   `json:"received_at"`
	ReportedAt string   `json:"reported_at,omitempty"`
	OffsetMs   int64    `json:"offset_ms"`
	RSSI       *float64 `json:"rssi,omitempty"`
	SNR        *float64 `json:"snr,omitempty"`
	RawBytes   int      `json:"raw_bytes"`
}
type pathResolutionMatch struct {
	ID   string `json:"id"`
	Name string `json:"name,omitempty"`
}
type pathHashResolution struct {
	Hash    string                `json:"hash"`
	State   string                `json:"state"`
	Matches []pathResolutionMatch `json:"matches"`
}

type observerReceiptComparison struct {
	AnchorID         uint64            `json:"anchor_id"`
	Fingerprint      string            `json:"packet_fingerprint"`
	FullFingerprint string `json:"full_packet_fingerprint"`
	AnchorReceivedAt string            `json:"anchor_received_at"`
	TimeWindowSecs   int               `json:"time_window_seconds"`
	ObserverCount    int               `json:"observer_count"`
	ReceiptCount     int               `json:"receipt_count"`
	Truncated        bool              `json:"truncated"`
	Receipts         []observerReceipt `json:"receipts"`
	Evidence         string            `json:"evidence"`
	PacketVersion    *uint8            `json:"packet_version,omitempty"`
	PacketType       *uint8            `json:"packet_type,omitempty"`
	RouteType        *uint8            `json:"route_type,omitempty"`
	TransportCode1   string            `json:"transport_code1,omitempty"`
	TransportCode2   string            `json:"transport_code2,omitempty"`
	ScopeState       string            `json:"scope_state"`
	HashSize         *uint8            `json:"hash_size,omitempty"`
	HopCount         *uint8            `json:"hop_count,omitempty"`
	TraceTag         *uint32           `json:"trace_tag,omitempty"`
	PathHashes       []string          `json:"path_hashes"`
	PathResolutions  []pathHashResolution `json:"path_resolutions"`
	PathResolutionLimited bool             `json:"path_resolution_limited"`
	AdvertNodeID     string            `json:"advert_node_id,omitempty"`
	AdvertRole       *uint8            `json:"advert_role,omitempty"`
	AdvertVerified   *bool             `json:"advert_verified,omitempty"`
	AdvertName       string            `json:"advert_name,omitempty"`
	AdvertLat        *float64          `json:"advert_lat,omitempty"`
	AdvertLon        *float64          `json:"advert_lon,omitempty"`
}

var observerPathHashPattern = regexp.MustCompile(`^[0-9a-f]{2,8}package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Individual reception evidence for one stored packet, correlated on the
// full SHA-256 fingerprint AND a bounded server-receipt-time window. No raw
// frames, payload, MQTT topic, channel keys, GPS or message text are returned.
// This is independent MIT implementation; no CoreScope/Beacon/Health Check
// source code is copied into this project.
type observerReceipt struct {
	ID         uint64   `json:"id"`
	ObserverID string   `json:"observer_id"`
	Region     string   `json:"region"`
	ReceivedAt string   `json:"received_at"`
	ReportedAt string   `json:"reported_at,omitempty"`
	OffsetMs   int64    `json:"offset_ms"`
	RSSI       *float64 `json:"rssi,omitempty"`
	SNR        *float64 `json:"snr,omitempty"`
	RawBytes   int      `json:"raw_bytes"`
}
type pathResolutionMatch struct {
	ID   string `json:"id"`
	Name string `json:"name,omitempty"`
}
type pathHashResolution struct {
	Hash    string                `json:"hash"`
	State   string                `json:"state"`
	Matches []pathResolutionMatch `json:"matches"`
}

type observerReceiptComparison struct {
	AnchorID         uint64            `json:"anchor_id"`
	Fingerprint      string            `json:"packet_fingerprint"`
	FullFingerprint string `json:"full_packet_fingerprint"`
	AnchorReceivedAt string            `json:"anchor_received_at"`
	TimeWindowSecs   int               `json:"time_window_seconds"`
	ObserverCount    int               `json:"observer_count"`
	ReceiptCount     int               `json:"receipt_count"`
	Truncated        bool              `json:"truncated"`
	Receipts         []observerReceipt `json:"receipts"`
	Evidence         string            `json:"evidence"`
	PacketVersion    *uint8            `json:"packet_version,omitempty"`
	PacketType       *uint8            `json:"packet_type,omitempty"`
	RouteType        *uint8            `json:"route_type,omitempty"`
	TransportCode1   string            `json:"transport_code1,omitempty"`
	TransportCode2   string            `json:"transport_code2,omitempty"`
	ScopeState       string            `json:"scope_state"`
	HashSize         *uint8            `json:"hash_size,omitempty"`
	HopCount         *uint8            `json:"hop_count,omitempty"`
	TraceTag         *uint32           `json:"trace_tag,omitempty"`
	PathHashes       []string          `json:"path_hashes"`
	PathResolutions  []pathHashResolution `json:"path_resolutions"`
	PathResolutionLimited bool             `json:"path_resolution_limited"`
	AdvertNodeID     string            `json:"advert_node_id,omitempty"`
	AdvertRole       *uint8            `json:"advert_role,omitempty"`
	AdvertVerified   *bool             `json:"advert_verified,omitempty"`
	AdvertName       string            `json:"advert_name,omitempty"`
	AdvertLat        *float64          `json:"advert_lat,omitempty"`
	AdvertLon        *float64          `json:"advert_lon,omitempty"`
}

)

const observerReceiptWindow = 30
const observerReceiptLimit = 250

func (s *server) registerObserverReceipts(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/admin/observer/path-candidates", s.protected(s.observerPathCandidates, false))
	mux.HandleFunc("GET /api/admin/observer/receipts", s.protected(func(w http.ResponseWriter, r *http.Request, sess adminSession) {
		if sess.role != "admin" {
			http.Error(w, "Nicht berechtigt", http.StatusForbidden)
			return
		}
		queryID := r.URL.Query().Get("id")
		if len(queryID) < 1 || len(queryID) > 20 || strings.Trim(queryID, "0123456789") != "" {
			http.Error(w, "Ungültige Beobachtungsnummer", http.StatusBadRequest)
			return
		}
		id, err := strconv.ParseUint(queryID, 10, 64)
		if err != nil || id == 0 {
			http.Error(w, "Ungültige Beobachtungsnummer", http.StatusBadRequest)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
		defer cancel()
		comparison, err := loadObserverReceipts(ctx, s.adminDB(), id)
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "Beobachtung nicht gefunden", http.StatusNotFound)
			return
		}
		if err != nil {
			http.Error(w, "Empfangsvergleich derzeit nicht verfügbar", http.StatusServiceUnavailable)
			return
		}
		writeJSON(w, comparison)
	}, false))
}

func loadObserverReceipts(ctx context.Context, db *sql.DB, anchorID uint64) (observerReceiptComparison, error) {
	out := observerReceiptComparison{
		AnchorID: anchorID, TimeWindowSecs: observerReceiptWindow,
		Receipts: []observerReceipt{}, PathResolutions: []pathHashResolution{},
		Evidence: "Gleicher vollständiger Paketfingerabdruck bei verschiedenen Observern innerhalb von ±30 Sekunden. Dies beweist weder einen bestimmten Funkpfad noch eine erfolgreiche Weiterleitung oder Zustellung.",
	}
	var fingerprint, pathJSON []byte
	var anchor time.Time
	var version, packetType, routeType, hashSize, hopCount, traceTag, advertRole sql.NullInt64
	var code1, code2, advertID, advertName sql.NullString
	var advertVerified sql.NullBool
	var advertLat, advertLon sql.NullFloat64
	err := db.QueryRowContext(ctx, `SELECT packet_fingerprint,received_at,packet_version,packet_type,route_type,HEX(transport_code1),HEX(transport_code2),scope_state,hash_size,hop_count,trace_tag,path_hashes,HEX(advert_node_hash),advert_role,advert_verified,advert_name,advert_lat,advert_lon FROM observer_observations WHERE id=?`, anchorID).Scan(&fingerprint, &anchor, &version, &packetType, &routeType, &code1, &code2, &out.ScopeState, &hashSize, &hopCount, &traceTag, &pathJSON, &advertID, &advertRole, &advertVerified, &advertName, &advertLat, &advertLon)
	if err != nil {
		return out, err
	}
	if len(fingerprint) != sha256.Size {
		return out, errors.New("unerwartete Paketfingerabdruckgröße")
	}
	out.Fingerprint = hex.EncodeToString(fingerprint[:8])
	out.FullFingerprint = hex.EncodeToString(fingerprint)
	out.AnchorReceivedAt = anchor.UTC().Format(time.RFC3339Nano)
	out.PacketVersion = sqlByteOrNil(version)
	out.PacketType = sqlByteOrNil(packetType)
	out.RouteType = sqlByteOrNil(routeType)
	out.HashSize = sqlByteOrNil(hashSize)
	out.HopCount = sqlByteOrNil(hopCount)
	out.AdvertRole = sqlByteOrNil(advertRole)
	if advertVerified.Valid {
		value := advertVerified.Bool
		out.AdvertVerified = &value
	}
	out.AdvertName = advertName.String
	out.AdvertLat = sqlFloatOrNil(advertLat)
	out.AdvertLon = sqlFloatOrNil(advertLon)
	if code1.Valid {
		out.TransportCode1 = strings.ToLower(code1.String)
	}
	if code2.Valid {
		out.TransportCode2 = strings.ToLower(code2.String)
	}
	if advertID.Valid {
		out.AdvertNodeID = strings.ToLower(advertID.String)
	}
	if traceTag.Valid {
		v := uint32(traceTag.Int64)
		out.TraceTag = &v
	}
	if json.Unmarshal(pathJSON, &out.PathHashes) != nil {
		out.PathHashes = []string{}
	}
	type verifiedNode struct{ id, name string }
	verifiedNodes := []verifiedNode{}
	nodeRows, nodeErr := db.QueryContext(ctx, `SELECT LOWER(HEX(advert_node_hash)),COALESCE(MAX(advert_name),'')
		FROM observer_observations
		WHERE received_at>=? AND advert_verified=TRUE AND advert_node_hash IS NOT NULL
		GROUP BY advert_node_hash ORDER BY MAX(received_at) DESC LIMIT 5001`, anchor.Add(-30*24*time.Hour))
	if nodeErr != nil {
		return out, nodeErr
	}
	for nodeRows.Next() {
		var node verifiedNode
		if nodeErr = nodeRows.Scan(&node.id, &node.name); nodeErr != nil {
			break
		}
		verifiedNodes = append(verifiedNodes, node)
	}
	if scanErr := nodeRows.Err(); nodeErr == nil {
		nodeErr = scanErr
	}
	nodeRows.Close()
	if nodeErr != nil {
		return out, nodeErr
	}
	if len(verifiedNodes) > 5000 {
		out.PathResolutionLimited = true
		verifiedNodes = verifiedNodes[:5000]
	}
	for _, pathHash := range out.PathHashes {
		normalized := strings.ToLower(pathHash)
		resolution := pathHashResolution{Hash: normalized, State: "unknown", Matches: []pathResolutionMatch{}}
		if !regexp.MustCompile(`^[0-9a-f]{2,8}package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Individual reception evidence for one stored packet, correlated on the
// full SHA-256 fingerprint AND a bounded server-receipt-time window. No raw
// frames, payload, MQTT topic, channel keys, GPS or message text are returned.
// This is independent MIT implementation; no CoreScope/Beacon/Health Check
// source code is copied into this project.
type observerReceipt struct {
	ID         uint64   `json:"id"`
	ObserverID string   `json:"observer_id"`
	Region     string   `json:"region"`
	ReceivedAt string   `json:"received_at"`
	ReportedAt string   `json:"reported_at,omitempty"`
	OffsetMs   int64    `json:"offset_ms"`
	RSSI       *float64 `json:"rssi,omitempty"`
	SNR        *float64 `json:"snr,omitempty"`
	RawBytes   int      `json:"raw_bytes"`
}
type pathResolutionMatch struct {
	ID   string `json:"id"`
	Name string `json:"name,omitempty"`
}
type pathHashResolution struct {
	Hash    string                `json:"hash"`
	State   string                `json:"state"`
	Matches []pathResolutionMatch `json:"matches"`
}

type observerReceiptComparison struct {
	AnchorID         uint64            `json:"anchor_id"`
	Fingerprint      string            `json:"packet_fingerprint"`
	FullFingerprint string `json:"full_packet_fingerprint"`
	AnchorReceivedAt string            `json:"anchor_received_at"`
	TimeWindowSecs   int               `json:"time_window_seconds"`
	ObserverCount    int               `json:"observer_count"`
	ReceiptCount     int               `json:"receipt_count"`
	Truncated        bool              `json:"truncated"`
	Receipts         []observerReceipt `json:"receipts"`
	Evidence         string            `json:"evidence"`
	PacketVersion    *uint8            `json:"packet_version,omitempty"`
	PacketType       *uint8            `json:"packet_type,omitempty"`
	RouteType        *uint8            `json:"route_type,omitempty"`
	TransportCode1   string            `json:"transport_code1,omitempty"`
	TransportCode2   string            `json:"transport_code2,omitempty"`
	ScopeState       string            `json:"scope_state"`
	HashSize         *uint8            `json:"hash_size,omitempty"`
	HopCount         *uint8            `json:"hop_count,omitempty"`
	TraceTag         *uint32           `json:"trace_tag,omitempty"`
	PathHashes       []string          `json:"path_hashes"`
	PathResolutions  []pathHashResolution `json:"path_resolutions"`
	PathResolutionLimited bool             `json:"path_resolution_limited"`
	AdvertNodeID     string            `json:"advert_node_id,omitempty"`
	AdvertRole       *uint8            `json:"advert_role,omitempty"`
	AdvertVerified   *bool             `json:"advert_verified,omitempty"`
	AdvertName       string            `json:"advert_name,omitempty"`
	AdvertLat        *float64          `json:"advert_lat,omitempty"`
	AdvertLon        *float64          `json:"advert_lon,omitempty"`
}

const observerReceiptWindow = 30
const observerReceiptLimit = 250

func (s *server) registerObserverReceipts(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/admin/observer/path-candidates", s.protected(s.observerPathCandidates, false))
	mux.HandleFunc("GET /api/admin/observer/receipts", s.protected(func(w http.ResponseWriter, r *http.Request, sess adminSession) {
		if sess.role != "admin" {
			http.Error(w, "Nicht berechtigt", http.StatusForbidden)
			return
		}
		queryID := r.URL.Query().Get("id")
		if len(queryID) < 1 || len(queryID) > 20 || strings.Trim(queryID, "0123456789") != "" {
			http.Error(w, "Ungültige Beobachtungsnummer", http.StatusBadRequest)
			return
		}
		id, err := strconv.ParseUint(queryID, 10, 64)
		if err != nil || id == 0 {
			http.Error(w, "Ungültige Beobachtungsnummer", http.StatusBadRequest)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
		defer cancel()
		comparison, err := loadObserverReceipts(ctx, s.adminDB(), id)
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "Beobachtung nicht gefunden", http.StatusNotFound)
			return
		}
		if err != nil {
			http.Error(w, "Empfangsvergleich derzeit nicht verfügbar", http.StatusServiceUnavailable)
			return
		}
		writeJSON(w, comparison)
	}, false))
}

func loadObserverReceipts(ctx context.Context, db *sql.DB, anchorID uint64) (observerReceiptComparison, error) {
	out := observerReceiptComparison{
		AnchorID: anchorID, TimeWindowSecs: observerReceiptWindow,
		Receipts: []observerReceipt{}, PathResolutions: []pathHashResolution{},
		Evidence: "Gleicher vollständiger Paketfingerabdruck bei verschiedenen Observern innerhalb von ±30 Sekunden. Dies beweist weder einen bestimmten Funkpfad noch eine erfolgreiche Weiterleitung oder Zustellung.",
	}
	var fingerprint, pathJSON []byte
	var anchor time.Time
	var version, packetType, routeType, hashSize, hopCount, traceTag, advertRole sql.NullInt64
	var code1, code2, advertID, advertName sql.NullString
	var advertVerified sql.NullBool
	var advertLat, advertLon sql.NullFloat64
	err := db.QueryRowContext(ctx, `SELECT packet_fingerprint,received_at,packet_version,packet_type,route_type,HEX(transport_code1),HEX(transport_code2),scope_state,hash_size,hop_count,trace_tag,path_hashes,HEX(advert_node_hash),advert_role,advert_verified,advert_name,advert_lat,advert_lon FROM observer_observations WHERE id=?`, anchorID).Scan(&fingerprint, &anchor, &version, &packetType, &routeType, &code1, &code2, &out.ScopeState, &hashSize, &hopCount, &traceTag, &pathJSON, &advertID, &advertRole, &advertVerified, &advertName, &advertLat, &advertLon)
	if err != nil {
		return out, err
	}
	if len(fingerprint) != sha256.Size {
		return out, errors.New("unerwartete Paketfingerabdruckgröße")
	}
	out.Fingerprint = hex.EncodeToString(fingerprint[:8])
	out.FullFingerprint = hex.EncodeToString(fingerprint)
	out.AnchorReceivedAt = anchor.UTC().Format(time.RFC3339Nano)
	out.PacketVersion = sqlByteOrNil(version)
	out.PacketType = sqlByteOrNil(packetType)
	out.RouteType = sqlByteOrNil(routeType)
	out.HashSize = sqlByteOrNil(hashSize)
	out.HopCount = sqlByteOrNil(hopCount)
	out.AdvertRole = sqlByteOrNil(advertRole)
	if advertVerified.Valid {
		value := advertVerified.Bool
		out.AdvertVerified = &value
	}
	out.AdvertName = advertName.String
	out.AdvertLat = sqlFloatOrNil(advertLat)
	out.AdvertLon = sqlFloatOrNil(advertLon)
	if code1.Valid {
		out.TransportCode1 = strings.ToLower(code1.String)
	}
	if code2.Valid {
		out.TransportCode2 = strings.ToLower(code2.String)
	}
	if advertID.Valid {
		out.AdvertNodeID = strings.ToLower(advertID.String)
	}
	if traceTag.Valid {
		v := uint32(traceTag.Int64)
		out.TraceTag = &v
	}
	if json.Unmarshal(pathJSON, &out.PathHashes) != nil {
		out.PathHashes = []string{}
	}
).MatchString(normalized) {
			resolution.State = "invalid"
			out.PathResolutions = append(out.PathResolutions, resolution)
			continue
		}
		for _, node := range verifiedNodes {
			if strings.HasPrefix(node.id, normalized) {
				if len(resolution.Matches) < 6 {
					resolution.Matches = append(resolution.Matches, pathResolutionMatch{ID: node.id, Name: node.name})
				}
			}
		}
		if out.PathResolutionLimited {
			resolution.State = "limited"
		} else if len(resolution.Matches) == 1 {
			resolution.State = "unique"
		} else if len(resolution.Matches) > 1 {
			resolution.State = "ambiguous"
		}
		out.PathResolutions = append(out.PathResolutions, resolution)
	}
	start, end := anchor.Add(-observerReceiptWindow*time.Second), anchor.Add(observerReceiptWindow*time.Second)
	if err = db.QueryRowContext(ctx, `SELECT COUNT(*), COUNT(DISTINCT observer_id)
		FROM observer_observations
		WHERE packet_fingerprint=? AND received_at BETWEEN ? AND ?`,
		fingerprint, start, end).Scan(&out.ReceiptCount, &out.ObserverCount); err != nil {
		return out, err
	}
	rows, err := db.QueryContext(ctx, `SELECT id,observer_id,region_code,received_at,
		reported_at,rssi,snr,raw_bytes
		FROM observer_observations
		WHERE packet_fingerprint=? AND received_at BETWEEN ? AND ?
		ORDER BY received_at ASC,id ASC LIMIT ?`,
		fingerprint, start, end, observerReceiptLimit)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	for rows.Next() {
		var item observerReceipt
		var received time.Time
		var reported sql.NullTime
		var rssi, snr sql.NullFloat64
		if err := rows.Scan(&item.ID, &item.ObserverID, &item.Region,
			&received, &reported, &rssi, &snr, &item.RawBytes); err != nil {
			return out, err
		}
		item.ReceivedAt = received.UTC().Format(time.RFC3339Nano)
		item.OffsetMs = received.Sub(anchor).Milliseconds()
		if reported.Valid {
			item.ReportedAt = reported.Time.UTC().Format(time.RFC3339Nano)
		}
		item.RSSI = sqlFloatOrNil(rssi)
		item.SNR = sqlFloatOrNil(snr)
		out.Receipts = append(out.Receipts, item)
	}
	if err := rows.Err(); err != nil {
		return out, err
	}
	out.Truncated = out.ReceiptCount > len(out.Receipts)
	return out, nil
}
