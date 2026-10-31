package main

import (
	"context"
	"database/sql"
	"errors"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/coder/websocket"
)

// The stream deliberately exposes only persisted, public routing/receiver
// metadata, never MQTT topic, raw packet, keys, coordinates or message text.
// It is separate from the publicly accessible /ws/status endpoint.
type observerStreamMessage struct {
	Kind           string   `json:"kind"`
	ID             string   `json:"id,omitempty"`
	cursor         uint64
	ObserverID     string   `json:"observer_id,omitempty"`
	SourceID       string   `json:"source_id,omitempty"`
	Region         string   `json:"region,omitempty"`
	ReceivedAt     string   `json:"received_at,omitempty"`
	Fingerprint    string   `json:"packet_fingerprint,omitempty"`
	PacketType     *uint8   `json:"packet_type,omitempty"`
	RouteType      *uint8   `json:"route_type,omitempty"`
	TransportCode1 string   `json:"transport_code1,omitempty"`
	TransportCode2 string   `json:"transport_code2,omitempty"`
	ScopeState     string   `json:"scope_state,omitempty"`
	PacketVersion  *uint8   `json:"packet_version,omitempty"`
	HashSize       *uint8   `json:"hash_size,omitempty"`
	HopCount       *uint8   `json:"hop_count,omitempty"`
	TraceTag       *uint32  `json:"trace_tag,omitempty"`
	PathHashes     []string `json:"path_hashes,omitempty"`
	RSSI           *float64 `json:"rssi,omitempty"`
	SNR            *float64 `json:"snr,omitempty"`
	RawBytes       int      `json:"raw_bytes,omitempty"`
}

func (s *server) registerObserverStream(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/admin/observer/stream", s.observerStream)
}

// observerStream is an admin-only, session-bound WebSocket over persisted
// observations. It never subscribes to MQTT or publishes any radio commands.
// Revalidation does not refresh idle sessions and immediately detects role
// downgrades, revocation, account deactivation and database unavailability.
func (s *server) observerStream(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("Origin") != s.origin {
		http.Error(w, "Origin nicht erlaubt", http.StatusForbidden)
		return
	}
	sess, ok, err := s.session(r)
	if err != nil {
		http.Error(w, "Admin-Datenbank nicht verfügbar", http.StatusServiceUnavailable)
		return
	}
	if !ok {
		http.Error(w, "Nicht angemeldet", http.StatusUnauthorized)
		return
	}
	if sess.role != "admin" {
		http.Error(w, "Nicht berechtigt", http.StatusForbidden)
		return
	}
	cookie, err := r.Cookie(adminCookie)
	if err != nil {
		http.Error(w, "Nicht angemeldet", http.StatusUnauthorized)
		return
	}
	tokenHash := digest(cookie.Value)
	db := s.adminDB()
	var cursor, newest uint64
	if err := db.QueryRowContext(r.Context(),
		"SELECT COALESCE(MAX(id),0) FROM observer_observations").Scan(&newest); err != nil {
		http.Error(w, "Observer-Dienst nicht verfügbar", http.StatusServiceUnavailable)
		return
	}
	cursor = newest
	backfillLimited := false
	if raw := r.URL.Query().Get("after"); raw != "" {
		requested, parseErr := strconv.ParseUint(raw, 10, 64)
		if parseErr != nil || requested > newest {
			http.Error(w, "Ungültiger Observer-Cursor", http.StatusBadRequest)
			return
		}
		// Bound backfill to the last 5,000 ACTUALLY persisted records,
		// not MAX(id)-5000: retention deletes create sparse auto-increment
		// IDs. Numeric subtraction could silently skip surviving receipts.
		// If fewer than 5,000 rows remain, there is no lower bound.
		var firstOfLatest uint64
		boundaryErr := db.QueryRowContext(r.Context(),
			"SELECT id FROM observer_observations ORDER BY id DESC LIMIT 1 OFFSET 4999").Scan(&firstOfLatest)
		if boundaryErr != nil && !errors.Is(boundaryErr, sql.ErrNoRows) {
			http.Error(w, "Observer-Wiederaufnahme nicht verfügbar", http.StatusServiceUnavailable)
			return
		}
		if boundaryErr == nil {
			if firstOfLatest==0 {
				http.Error(w, "Observer-Wiederaufnahme nicht verfügbar", http.StatusServiceUnavailable)
				return
			}
			bounded := observerBackfillStart(requested, firstOfLatest)
			backfillLimited = bounded > requested
			requested = bounded
		}
		cursor = requested
	}
	select {
	case s.slots <- struct{}{}:
		defer func() { <-s.slots }()
	default:
		http.Error(w, "Zu viele Verbindungen", http.StatusTooManyRequests)
		return
	}
	c, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		// The exact application Origin was already checked above.
		InsecureSkipVerify: true,
	})
	if err != nil {
		return
	}
	defer c.CloseNow()
	c.SetReadLimit(1024)
	ctx := c.CloseRead(r.Context())
	if err := observerStreamWrite(ctx, c, observerStreamMessage{Kind: "connected"}); err != nil {
		return
	}
	if backfillLimited {
		// Explicitly disclose the history gap. A clamped replay cannot
		// certify complete delivery; older rows remain REST-queryable.
		if err:=observerStreamWrite(ctx,c,observerStreamMessage{Kind:"backfill_limited"});err!=nil {return}
	}
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
		live, err := observerStreamSessionLive(ctx, db, tokenHash)
		if err != nil || !live {
			_ = c.Close(websocket.StatusPolicyViolation, "Admin-Sitzung nicht mehr gültig")
			return
		}
		messages, err := readObserverStreamBatch(ctx, db, cursor, 48)
		if err != nil {
			_ = c.Close(websocket.StatusInternalError, "Observer-Daten derzeit nicht verfügbar")
			return
		}
		for _, msg := range messages {
			if err := observerStreamWrite(ctx, c, msg); err != nil {
				return
			}
			cursor = msg.cursor
		}
	}
}

// Backfill starts immediately before the 5,000th-newest persisted row.
// This is a row-count boundary, never a numeric ID subtraction.
func observerBackfillStart(requested, firstOfLatest uint64) uint64 {
	if firstOfLatest==0{return requested}
	lowest:=firstOfLatest-1
	if requested<lowest{return lowest}
	return requested
}

func observerStreamSessionLive(ctx context.Context, db *sql.DB, tokenHash string) (bool, error) {
	var role string
	err := db.QueryRowContext(ctx, `SELECT a.role FROM admin_sessions s
		JOIN admin_accounts a ON a.id=s.admin_id
		WHERE s.token_hash=? AND a.active=TRUE AND a.role='admin'
		AND s.expires_at>UTC_TIMESTAMP(6)
		AND s.seen_at>DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 30 MINUTE)`,
		tokenHash).Scan(&role)
	if err == sql.ErrNoRows {
		return false, nil
	}
	return err == nil && role == "admin", err
}

func readObserverStreamBatch(ctx context.Context, db *sql.DB, after uint64, limit int) ([]observerStreamMessage, error) {
	if limit < 1 || limit > 48 {
		limit = 48
	}
	rows, err := db.QueryContext(ctx, `SELECT id,observer_id,source_id,region_code,received_at,
		HEX(packet_fingerprint),packet_version,packet_type,route_type,HEX(transport_code1),HEX(transport_code2),scope_state,hash_size,hop_count,trace_tag,path_hashes,rssi,snr,raw_bytes
		FROM observer_observations WHERE id>? ORDER BY id ASC LIMIT ?`, after, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := make([]observerStreamMessage, 0, limit)
	for rows.Next() {
		var msg observerStreamMessage
		var at time.Time
		var fingerprint string
		var code1, code2 sql.NullString
		var version, packetType, routeType, hashSize, hopCount, traceTag sql.NullInt64
		var pathJSON []byte
		var rssi, snr sql.NullFloat64
		if err := rows.Scan(&msg.cursor, &msg.ObserverID, &msg.SourceID, &msg.Region,
			&at, &fingerprint, &version, &packetType, &routeType, &code1, &code2, &msg.ScopeState, &hashSize, &hopCount, &traceTag, &pathJSON, &rssi, &snr, &msg.RawBytes); err != nil {
			return nil, err
		}
		msg.ID=strconv.FormatUint(msg.cursor,10)
		msg.Kind = "observation"
		msg.ReceivedAt = at.UTC().Format(time.RFC3339Nano)
		// Short fingerprint permits grouping, not reverse reconstruction.
		if len(fingerprint) >= 16 {
			msg.Fingerprint = strings.ToLower(fingerprint[:16])
		}
		if packetType.Valid && packetType.Int64 >= 0 && packetType.Int64 <= 255 {
			v := uint8(packetType.Int64)
			msg.PacketType = &v
		}
		if routeType.Valid && routeType.Int64 >= 0 && routeType.Int64 <= 255 {
			v := uint8(routeType.Int64)
			msg.RouteType = &v
		}
		if code1.Valid {
			msg.TransportCode1 = strings.ToLower(code1.String)
		}
		if code2.Valid {
			msg.TransportCode2 = strings.ToLower(code2.String)
		}
		// Never wrap malformed SMALLINT or BIGINT metadata into an
		// unrelated byte/trace tag. The REST API already uses this same
		// checked converter for nullable packet fields.
		msg.PacketVersion = sqlByteOrNil(version)
		msg.HashSize = sqlByteOrNil(hashSize)
		msg.HopCount = sqlByteOrNil(hopCount)
		if traceTag.Valid && traceTag.Int64 >= 0 && traceTag.Int64 <= 0xFFFFFFFF {
			v := uint32(traceTag.Int64)
			msg.TraceTag = &v
		}
		_ = json.Unmarshal(pathJSON, &msg.PathHashes)
		if rssi.Valid {
			v := rssi.Float64
			msg.RSSI = &v
		}
		if snr.Valid {
			v := snr.Float64
			msg.SNR = &v
		}
		result = append(result, msg)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return result, nil
}

func observerStreamWrite(ctx context.Context, c *websocket.Conn, msg observerStreamMessage) error {
	payload, err := json.Marshal(msg)
	if err != nil {
		return err
	}
	deadline, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	return c.Write(deadline, websocket.MessageText, payload)
}
