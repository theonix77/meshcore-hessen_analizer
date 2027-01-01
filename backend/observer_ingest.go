package main

import (
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	"database/sql"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

// Only reception metadata shared by common meshcore MQTT publishers is
// accepted. Plaintext, keys and unknown JSON fields are discarded. Public
// ADVERT names/coordinates are retained only after Ed25519 verification.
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
	ID             string   `json:"id"`
	ObserverID     string   `json:"observer_id"`
	SourceID       string   `json:"source_id"`
	Region         string   `json:"region"`
	ReceivedAt     string   `json:"received_at"`
	ReportedAt     string   `json:"reported_at,omitempty"`
	Fingerprint    string   `json:"packet_fingerprint"`
	PacketType     *uint8   `json:"packet_type,omitempty"`
	RouteType      *uint8   `json:"route_type,omitempty"`
	PacketVersion  *uint8   `json:"packet_version,omitempty"`
	HashSize       *uint8   `json:"hash_size,omitempty"`
	HopCount       *uint8   `json:"hop_count,omitempty"`
	TraceTag       *uint32  `json:"trace_tag,omitempty"`
	PathHashes     []string `json:"path_hashes,omitempty"`
	AdvertNodeID   string   `json:"advert_node_id,omitempty"`
	AdvertVerified bool     `json:"advert_verified,omitempty"`
	AdvertSearchNodeID string `json:"advert_search_node_id,omitempty"`
	AdvertName string `json:"advert_name,omitempty"`
	AdvertRole     *uint8   `json:"advert_role,omitempty"`
	TransportCode1 string   `json:"transport_code1,omitempty"`
	TransportCode2 string   `json:"transport_code2,omitempty"`
	ScopeState     string   `json:"scope_state"`
	RSSI           *float64 `json:"rssi,omitempty"`
	SNR            *float64 `json:"snr,omitempty"`
	RawBytes       int      `json:"raw_bytes"`
	SeenBy         int      `json:"seen_by"`
}

type observerSeriesPoint struct {
	Bucket      string   `json:"bucket"`
	Packets     int      `json:"packets"`
	Observers   int      `json:"observers"`
	AverageRSSI *float64 `json:"average_rssi,omitempty"`
	AverageSNR  *float64 `json:"average_snr,omitempty"`
}

type packetMetadata struct {
	PacketType, RouteType, Version, HashSize, HopCount uint8
	TraceTag                                           *uint32
	TraceForwardedSNRs                                []float64
	PathHashes                                         []string
	AdvertNodeHash                                     []byte
	AdvertPrefix                                       []byte
	AdvertRole                                         *uint8
	AdvertTimestamp                                    *uint32
	AdvertVerified                                     *bool
	AdvertName                                         string
	AdvertLat, AdvertLon                               *float64
	TransportCode1, TransportCode2                     []byte
	ScopeState                                         string
}
type invalidObservationError struct{ message string }
type observerSourceContextKey struct{}

func (e invalidObservationError) Error() string { return e.message }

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

func mqttTopicMatches(filter, topic string) bool {
	fp, tp := strings.Split(filter, "/"), strings.Split(topic, "/")
	for i, part := range fp {
		if part == "#" {
			return i == len(fp)-1
		}
		if i >= len(tp) || (part != "+" && part != tp[i]) {
			return false
		}
	}
	return len(fp) == len(tp)
}

func topicIdentity(topic, expectedObserver, allowedFilter string) (region, observer string, ok bool) {
	if len(topic) == 0 || len(topic) > 512 {
		return "", "", false
	}
	parts := strings.Split(topic, "/")
	if len(parts) >= 4 && parts[0] == "meshcore" && parts[3] == "packets" {
		region, observer = strings.TrimSpace(parts[1]), strings.TrimSpace(parts[2])
	} else if len(parts) == 3 && parts[0] == "meshcore" && parts[2] == "packets" {
		region, observer = strings.TrimSpace(parts[1]), strings.TrimSpace(expectedObserver)
	} else {
		return "", "", false
	}
	allowed, err := observerAllowlist(expectedObserver)
	if err != nil || observer == "" || !allowed[observer] || !mqttTopicMatches(allowedFilter, topic) || len(observer) > 128 || len(region) > 32 {
		return "", "", false
	}
	for _, value := range []string{region, observer} {
		if strings.ContainsAny(value, "\x00\r\n\t") {
			return "", "", false
		}
	}
	return region, observer, true
}

func observerAllowlist(value string) (map[string]bool, error) {
	result := map[string]bool{}
	for _, raw := range strings.Split(value, ",") {
		id := strings.TrimSpace(raw)
		if id == "" {
			continue
		}
		if len(id) > 128 || strings.ContainsAny(id, "\x00\r\n\t/#+") {
			return nil, invalidObservationError{"Observer-Kennung enthält unzulässige Zeichen"}
		}
		result[id] = true
	}
	if len(result) == 0 && strings.TrimSpace(value) != "" {
		return nil, invalidObservationError{"keine gültige Observer-Kennung"}
	}
	return result, nil
}

// Adapted from meshcore.js Packet.fromBytes at commit
// 26193c059fcd1d0524f1ad5b19fd88287ecc5c61 (MIT, Liam Cottle).
// Enforce firmware MAX_PATH_SIZE=64, consistent with the local TS parser.
// Only the public header and path bounds are inspected; payload bytes are not
// returned or persisted.
func packetHeaderMetadata(raw []byte) (packetMetadata, bool) {
	if len(raw) < 2 || len(raw) > 254 {
		return packetMetadata{}, false
	}
	header := corescopeDecodeHeader(raw[0])
	meta := packetMetadata{RouteType: header.RouteType, PacketType: header.PayloadType, Version: header.PayloadVersion, ScopeState: "unscoped"}
	pathHeader := 1
	if meta.RouteType == 0 || meta.RouteType == 3 {
		if len(raw) < 6 {
			return packetMetadata{}, false
		}
		meta.TransportCode1 = append([]byte(nil), raw[1:3]...)
		meta.TransportCode2 = append([]byte(nil), raw[3:5]...)
		meta.ScopeState = "unresolved"
		pathHeader += 4
	}
	if pathHeader >= len(raw) {
		return packetMetadata{}, false
	}
	path, pathBytes, validPath := corescopeDecodePath(raw[pathHeader],raw,pathHeader+1)
	if !validPath {
		return packetMetadata{}, false
	}
	meta.HashSize,meta.HopCount,meta.PathHashes=path.HashSize,path.HashCount,path.Hops
	payloadOffset := pathHeader + 1 + pathBytes
	if payloadOffset >= len(raw) || len(raw)-payloadOffset > 184 {
		return packetMetadata{}, false
	}
	payload := raw[payloadOffset:]
	// Only payload version 1 has a published TRACE body layout.
	if meta.Version == 0 && meta.PacketType == 9 {
		if len(payload) < 9 {
			return packetMetadata{}, false
		}
		tag := uint32(payload[0]) | uint32(payload[1])<<8 | uint32(payload[2])<<16 | uint32(payload[3])<<24
		width := 1 << int(payload[8]&3)
		tracePath := payload[9:]
		if width > 4 || len(tracePath)%width != 0 || len(tracePath)/width > 63 {
			return packetMetadata{}, false
		}
		meta.TraceTag = &tag
		// Official direct TRACE uses the wire path bytes as signed quarter-
		// dB SNR measurements. Its payload contains the entire requested
		// route; that is NOT a list of already traversed nodes.
		if meta.RouteType==2 {
			if path.HashSize!=1 || pathBytes>len(tracePath)/width {return packetMetadata{},false}
			meta.TraceForwardedSNRs=make([]float64,0,pathBytes)
			for _,value:=range raw[pathHeader+1:payloadOffset] {
				meta.TraceForwardedSNRs=append(meta.TraceForwardedSNRs,float64(int8(value))/4)
			}
		}
		meta.HashSize = uint8(width)
		meta.HopCount = uint8(len(tracePath) / width)
		meta.PathHashes = meta.PathHashes[:0]
		for offset := 0; offset < len(tracePath); offset += width {
			meta.PathHashes = append(meta.PathHashes, hex.EncodeToString(tracePath[offset:offset+width]))
		}
	}
	// ADVERT Ed25519 fields, role and coordinates are specified for v1 only.
	if meta.Version == 0 && meta.PacketType == 4 && len(payload) >= 101 {
		signed := make([]byte, 0, 37+len(payload)-100)
		signed = append(signed, payload[:36]...)
		signed = append(signed, payload[100:]...)
		if !validAdvertPublicKey(payload[:32]) || !ed25519.Verify(ed25519.PublicKey(payload[:32]), signed, payload[36:100]) {
			return packetMetadata{}, false
		}
		verified := true
		meta.AdvertVerified = &verified
		node := sha256.Sum256(payload[:32])
		meta.AdvertNodeHash = node[:]
		prefixSize := int(meta.HashSize)
		if prefixSize > 3 {
			prefixSize = 3
		}
		meta.AdvertPrefix = append([]byte(nil), payload[:prefixSize]...)
		timestamp := binary.LittleEndian.Uint32(payload[32:36])
		meta.AdvertTimestamp = &timestamp
		role := payload[100] & 0x0f
		meta.AdvertRole = &role
		appData := payload[100:]
		flags, cursor := appData[0], 1
		if flags&0x10 != 0 {
			if len(appData) < cursor+8 {
				return packetMetadata{}, false
			}
			lat := float64(int32(binary.LittleEndian.Uint32(appData[cursor:cursor+4]))) / 1_000_000
			lon := float64(int32(binary.LittleEndian.Uint32(appData[cursor+4:cursor+8]))) / 1_000_000
			if lat < -90 || lat > 90 || lon < -180 || lon > 180 {
				return packetMetadata{}, false
			}
			meta.AdvertLat, meta.AdvertLon = &lat, &lon
			cursor += 8
		}
		for _, flag := range []byte{0x20, 0x40} {
			if flags&flag != 0 {
				if len(appData) < cursor+2 {
					return packetMetadata{}, false
				}
				cursor += 2
			}
		}
		if flags&0x80 != 0 {
			name := string(appData[cursor:])
			if !utf8.ValidString(name) || len([]byte(name)) > 96 || strings.IndexFunc(name,unicode.IsControl)>=0 {
				return packetMetadata{}, false
			}
			meta.AdvertName = strings.TrimSpace(name)
		}
	}
	return meta, true
}

// packetContentIdentity adapts the public Packet::calculatePacketHash
// algorithm from meshcore-dev/MeshCore/src/Packet.cpp: SHA-256 of the packet
// payload type followed by the unchanged payload. TRACE also includes the
// path_len descriptor because the official algorithm distinguishes it.
// This is NOT a sender ID or a proof that a particular hop forwarded data.
// The strict parser has already rejected malformed frames before this runs.
func packetContentIdentity(raw []byte, meta packetMetadata) ([]byte, bool) {
	if len(raw) < 2 || meta.Version != 0 {
		// v1 on-wire layout only; unknown/future versions fail closed.
		return nil, false
	}
	offset := 1
	if meta.RouteType == 0 || meta.RouteType == 3 {
		offset += 4
	}
	if offset >= len(raw) {
		return nil, false
	}
	pathHeader := raw[offset]
	pathBytes := int(pathHeader&63) * int((pathHeader>>6)+1)
	payloadOffset := offset + 1 + pathBytes
	if (pathHeader>>6) == 3 || pathBytes > 64 ||
		payloadOffset >= len(raw) || len(raw)-payloadOffset > 184 {
		return nil, false
	}
	hash := sha256.New()
	hash.Write([]byte{meta.PacketType})
	if meta.PacketType == 9 {
		hash.Write([]byte{pathHeader})
	}
	hash.Write(raw[payloadOffset:])
	return hash.Sum(nil), true
}

func (m *integrationManager) ingestObservation(ctx context.Context, topic string, payload []byte, expectedObserver, allowedFilter string) error {
 return m.ingestObservationTx(ctx,topic,payload,expectedObserver,allowedFilter,nil)
}
func (m *integrationManager) ingestObservationTx(ctx context.Context, topic string, payload []byte, expectedObserver, allowedFilter string, externalTx *sql.Tx) error {
 region, observer, ok := topicIdentity(topic, expectedObserver, allowedFilter)
	if !ok {
		return invalidObservationError{"nicht autorisiertes MQTT-Topic oder Observer-Kennung"}
	}
	var envelope observerEnvelope
	if err := json.Unmarshal(payload, &envelope); err != nil {
		return invalidObservationError{"ungültiges MQTT-JSON"}
	}
	decoded, err := hex.DecodeString(strings.TrimSpace(envelope.Raw))
	meta, validPacket := packetHeaderMetadata(decoded)
	if err != nil || !validPacket {
		return invalidObservationError{"ungültiges MeshCore-Raw-Hex"}
	}
	fingerprint := sha256.Sum256(decoded)
	contentIdentity, _ := packetContentIdentity(decoded, meta)
	rssi := boundedSignal(envelope.RSSI, -180, 20)
	if rssi == nil {
		rssi = boundedSignal(envelope.RSSIUpper, -180, 20)
	}
	snr := boundedSignal(envelope.SNR, -80, 80)
	if snr == nil {
		snr = boundedSignal(envelope.SNRUpper, -80, 80)
	}
	reported := reportedTime(envelope.Timestamp, envelope.RXTime)
	var advertDrift *int64
	if meta.AdvertVerified != nil && *meta.AdvertVerified && meta.AdvertTimestamp != nil {
		value := time.Now().UTC().Unix() - int64(*meta.AdvertTimestamp)
		advertDrift = &value
	}
	if reported != nil && (reported.After(time.Now().Add(10*time.Minute)) || reported.Before(time.Now().AddDate(-1, 0, 0))) {
		reported = nil
	}
	pathJSON, _ := json.Marshal(meta.PathHashes)
 var traceSNRJSON any
 if meta.TraceForwardedSNRs!=nil {traceSNRJSON,_=json.Marshal(meta.TraceForwardedSNRs)}
 sourceID, _ := ctx.Value(observerSourceContextKey{}).(string)
 var matchedScopes []mhcScopeMatch
 if m.mhc!=nil && len(contentIdentity)==32{
  // Authentication and exact test marker matching occur exclusively in
  // memory AFTER the broker topic/observer whitelist and frame validation.
  matchedScopes=m.mhc.matchingSessionScopes(decoded,meta,time.Now().UTC())
 }
 insertDB:=func(exec func(string,...any)(sql.Result,error))(sql.Result,error){
  return exec(`INSERT INTO observer_observations
 (observer_id,source_id,region_code,topic,received_at,reported_at,packet_fingerprint,packet_content_hash,packet_version,packet_type,route_type,transport_code1,transport_code2,scope_state,hash_size,hop_count,trace_tag,path_hashes,trace_forwarded_snrs,advert_node_hash,advert_prefix,advert_role,advert_verified,advert_name,advert_lat,advert_lon,advert_timestamp,advert_clock_drift_seconds,rssi,snr,raw_bytes)
 VALUES(?,?,?,?,UTC_TIMESTAMP(6),?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, observer, sourceID, region, topic, reported, fingerprint[:], contentIdentity, meta.Version, meta.PacketType, meta.RouteType, meta.TransportCode1, meta.TransportCode2, meta.ScopeState, meta.HashSize, meta.HopCount, meta.TraceTag, pathJSON, traceSNRJSON, meta.AdvertNodeHash, meta.AdvertPrefix, meta.AdvertRole, meta.AdvertVerified, nilIfEmpty(meta.AdvertName), meta.AdvertLat, meta.AdvertLon, meta.AdvertTimestamp, advertDrift, rssi, snr, len(decoded))
 }
 if len(matchedScopes)==0{
  if externalTx!=nil {
   _,err=insertDB(func(query string,args ...any)(sql.Result,error){return externalTx.ExecContext(ctx,query,args...)})
   return err
  }
  _,err=insertDB(func(query string,args ...any)(sql.Result,error){return m.db.ExecContext(ctx,query,args...)})
  return err
 }
 tx:=externalTx
 ownsTx:=tx==nil
 if ownsTx {
  tx,err=m.db.BeginTx(ctx,nil)
  if err!=nil{return err}
  defer tx.Rollback()
 }
 result,err:=insertDB(func(query string,args ...any)(sql.Result,error){return tx.ExecContext(ctx,query,args...)})
 if err!=nil{return err}
 observationID,err:=result.LastInsertId()
 if err!=nil{return err}
 for _,match:=range matchedScopes{
  scopeJSON,scopeErr:=json.Marshal(match.Evidence)
  if scopeErr!=nil{return scopeErr}
  // The session may have been stopped concurrently. The database clock is
  // authoritative and an ended session cannot gain new receipt rows.
  _,err=tx.ExecContext(ctx,`INSERT INTO observer_mhc_receipts(session_id,observation_id,packet_content_hash,matched_at,scope_evidence)
   SELECT id,?,?,UTC_TIMESTAMP(6),? FROM observer_mhc_sessions
   WHERE id=? AND starts_at<=UTC_TIMESTAMP(6) AND ends_at>UTC_TIMESTAMP(6)
     AND stopped_at IS NULL AND interrupted_at IS NULL AND completed_at IS NULL`,
   observationID,contentIdentity,scopeJSON,match.ID)
  if err!=nil{return err}
 }
 if ownsTx{return tx.Commit()}
 return nil
}

// MQTT 3.1.1 DUP is only a transport retry hint, NOT a stable reception ID.
// A subscriber cannot assume that it has received the earlier PUBLISH (OASIS
// 3.3.1.1). Nor does a matching frame fingerprint identify a single reception:
// two legitimate RX events may contain identical frames even on one broker.
// Persist every authorized delivery instead of silently losing RF evidence.
// QoS 1 can therefore yield more than one stored delivery for a single
// application message. Counts describe received MQTT records, not proven
// distinct radio receptions. Exact dedup needs an authenticated, stable event
// ID from the publisher or an appropriate persistent transport identity.
func (m *integrationManager) ingestObservationDelivery(ctx context.Context, topic string, payload []byte, expectedObserver, allowedFilter string, _ bool) error {
	return m.ingestObservation(ctx, topic, payload, expectedObserver, allowedFilter)
}

func nilIfEmpty(value string) any {
	if value == "" {
		return nil
	}
	return value
}

// Shared expression for the displayed count and minimum-observer filter.
// A match is exact full frame fingerprint within ±30 seconds, not a unique RF event.
const observerSeenBySQL = `(SELECT COUNT(DISTINCT x.observer_id) FROM observer_observations x WHERE x.packet_fingerprint=o.packet_fingerprint AND x.received_at BETWEEN DATE_SUB(o.received_at,INTERVAL 30 SECOND) AND DATE_ADD(o.received_at,INTERVAL 30 SECOND))`

func (s *server) observerAnalytics(w http.ResponseWriter, r *http.Request, sess adminSession) {
	if sess.role != "admin" {
		http.Error(w, "Nicht berechtigt", http.StatusForbidden)
		return
	}
	q := r.URL.Query()
	searchOnly := q.Get("search_only") == "1"
	if searchOnly && strings.TrimSpace(q.Get("search")) == "" {
		http.Error(w, "Suchbegriff erforderlich", 400)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
	defer cancel()
	limit := 100
	if raw := q.Get("limit"); raw != "" {
		parsed, parseErr := strconv.Atoi(raw)
		if parseErr != nil || parsed < 25 || parsed > 200 {
			http.Error(w, "Limit muss zwischen 25 und 200 liegen", 400)
			return
		}
		limit = parsed
	}
	hours, err := strconv.Atoi(q.Get("hours"))
	if err != nil || hours == 0 {
		hours = 24
	}
	if hours < 1 || hours > 720 {
		http.Error(w, "Zeitraum muss zwischen 1 und 720 Stunden liegen", 400)
		return
	}
	conditions := []string{"o.received_at>=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL ? HOUR)"}
	args := []any{hours}
	// Absolute, bounded receive-time window for protected history replay. It
	// replaces the moving hours filter; the ID cursor and other filters remain.
	historyFrom, historyTo := q.Get("history_from"), q.Get("history_to")
	absoluteHistory := q.Has("history_from") || q.Has("history_to")
	if absoluteHistory {
		from, fromErr := time.Parse(time.RFC3339Nano, historyFrom)
		to, toErr := time.Parse(time.RFC3339Nano, historyTo)
		now := time.Now().UTC()
		if len(q["history_from"]) != 1 || len(q["history_to"]) != 1 || fromErr != nil || toErr != nil || !from.Before(to) || from.Before(now.Add(-720*time.Hour)) || to.After(now) || searchOnly {
			http.Error(w, "Historienzeitraum muss vollständig und innerhalb der letzten 30 Tage liegen", 400)
			return
		}
		conditions = []string{"o.received_at>=?", "o.received_at<=?"}
		args = []any{from.UTC(), to.UTC()}
	}
	if raw := q.Get("min_observers"); raw != "" {
		minimum, parseErr := strconv.Atoi(raw)
		if parseErr != nil || minimum < 2 || minimum > 50 || strconv.Itoa(minimum) != raw {
			http.Error(w, "Mindestzahl Observer muss zwischen 2 und 50 liegen", 400)
			return
		}
		conditions = append(conditions, observerSeenBySQL+">=?")
		args = append(args, minimum)
	}
	addText := func(column, value string, limit int) bool {
		value = strings.TrimSpace(value)
		if value == "" {
			return true
		}
		if len(value) > limit || strings.ContainsAny(value, "\x00\r\n\t") {
			return false
		}
		conditions = append(conditions, column+"=?")
		args = append(args, value)
		return true
	}
	if !addText("o.observer_id", q.Get("observer"), 128) || !addText("o.region_code", q.Get("region"), 32) {
		http.Error(w, "Ungültiger Filter", 400)
		return
	}
	if source := strings.ToLower(strings.TrimSpace(q.Get("source"))); source != "" {
		decoded, decodeErr := hex.DecodeString(source)
		if decodeErr != nil || len(decoded) != 16 {
			http.Error(w, "Ungültige Broker-Quellenkennung", 400)
			return
		}
		conditions = append(conditions, "o.source_id=?")
		args = append(args, source)
	}
	if scope := q.Get("scope_state"); scope != "" {
		if scope != "unscoped" && scope != "unresolved" && scope != "resolved" {
			http.Error(w, "Ungültiger Scope-Filter", 400)
			return
		}
		conditions = append(conditions, "o.scope_state=?")
		args = append(args, scope)
	}
	if code := strings.ToLower(strings.TrimSpace(q.Get("transport_code1"))); code != "" {
		decodedCode, decodeErr := hex.DecodeString(code)
		if decodeErr != nil || len(decodedCode) != 2 {
			http.Error(w, "Transportcode muss vier Hexzeichen enthalten", 400)
			return
		}
		conditions = append(conditions, "o.transport_code1=?")
		args = append(args, decodedCode)
	}
	for _, filter := range []struct{ name, column string }{{"packet_type", "o.packet_type"}, {"route_type", "o.route_type"}} {
		if value := q.Get(filter.name); value != "" {
			n, e := strconv.Atoi(value)
			if e != nil || n < 0 || n > 15 {
				http.Error(w, "Ungültiger Filter", 400)
				return
			}
			conditions = append(conditions, filter.column+"=?")
			args = append(args, n)
		}
	}
	if search := strings.ToLower(strings.TrimSpace(q.Get("search"))); search != "" {
		if len(search) > 64 || strings.ContainsAny(search, "\x00\r\n\t") {
			http.Error(w, "Ungültige Suche", 400)
			return
		}
		conditions = append(conditions, `(LOCATE(?,LOWER(o.observer_id))>0 OR LOCATE(?,LOWER(o.region_code))>0 OR LOCATE(?,LOWER(HEX(o.packet_fingerprint)))=1 OR LOCATE(?,LOWER(HEX(o.advert_node_hash)))=1 OR (o.advert_verified=TRUE AND LOCATE(?,LOWER(COALESCE(o.advert_name,'')))>0))`)
		args = append(args, search, search, search, search, search)
	}
	where := " WHERE " + strings.Join(conditions, " AND ")
	listWhere, listArgs := where, append([]any(nil), args...)
	if raw := q.Get("before"); raw != "" {
		before, parseErr := strconv.ParseUint(raw, 10, 64)
		if parseErr != nil || before == 0 {
			http.Error(w, "Ungültiger Seitencursor", 400)
			return
		}
		listWhere += " AND o.id<?"
		listArgs = append(listArgs, before)
	}
	listArgs = append(listArgs, limit+1)
	rows, err := s.adminDB().QueryContext(ctx, `SELECT o.id,o.observer_id,o.source_id,o.region_code,o.received_at,o.reported_at,
	 HEX(o.packet_fingerprint),o.packet_version,o.packet_type,o.route_type,HEX(o.transport_code1),HEX(o.transport_code2),o.scope_state,o.hash_size,o.hop_count,o.trace_tag,o.path_hashes,HEX(o.advert_node_hash),o.advert_role,o.advert_verified,o.advert_name,o.rssi,o.snr,o.raw_bytes,
 `+observerSeenBySQL+`
	 FROM observer_observations o`+listWhere+` ORDER BY o.id DESC LIMIT ?`, listArgs...)
	if err != nil {
		http.Error(w, "Observer-Auswertung nicht verfügbar", 503)
		return
	}
	defer rows.Close()
	items := make([]observerObservation, 0)
	for rows.Next() {
		var item observerObservation
		var observationID uint64
		var received time.Time
		var reported sql.NullTime
		var version, packetType, routeType, hashSize, hopCount, traceTag, advertRole sql.NullInt64
		var code1, code2 sql.NullString
		var pathJSON []byte
		var advertHash, advertName sql.NullString
		var advertVerified sql.NullBool
		var rssi, snr sql.NullFloat64
		if err = rows.Scan(&observationID, &item.ObserverID, &item.SourceID, &item.Region, &received, &reported, &item.Fingerprint, &version, &packetType, &routeType, &code1, &code2, &item.ScopeState, &hashSize, &hopCount, &traceTag, &pathJSON, &advertHash, &advertRole, &advertVerified, &advertName, &rssi, &snr, &item.RawBytes, &item.SeenBy); err != nil {
			http.Error(w, "Observer-Auswertung nicht verfügbar", 503)
			return
		}
		item.ID=strconv.FormatUint(observationID,10)
		item.ReceivedAt = received.UTC().Format(time.RFC3339Nano)
		if reported.Valid {
			item.ReportedAt = reported.Time.UTC().Format(time.RFC3339Nano)
		}
		item.PacketType=sqlByteOrNil(packetType)
		item.RouteType=sqlByteOrNil(routeType)
		if code1.Valid {
			item.TransportCode1 = strings.ToLower(code1.String)
		}
		if code2.Valid {
			item.TransportCode2 = strings.ToLower(code2.String)
		}
		item.PacketVersion=sqlByteOrNil(version)
		item.HashSize=sqlByteOrNil(hashSize)
		item.HopCount=sqlByteOrNil(hopCount)
		if traceTag.Valid && traceTag.Int64>=0 && traceTag.Int64<=0xFFFFFFFF {
			value:=uint32(traceTag.Int64)
			item.TraceTag=&value
		}
		_ = json.Unmarshal(pathJSON, &item.PathHashes)
		if advertHash.Valid && len(advertHash.String) >= 16 {
			item.AdvertNodeID = strings.ToLower(advertHash.String[:16])
		}
		// Full SHA-256 pseudonym only from a signature-verified ADVERT; never a routing prefix or public key.
		if advertVerified.Valid && advertVerified.Bool && advertHash.Valid && len(advertHash.String) == 64 {
			item.AdvertVerified = true
			item.AdvertSearchNodeID = strings.ToLower(advertHash.String)
			item.AdvertName = advertName.String
		}
		item.AdvertRole=sqlByteOrNil(advertRole)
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
	hasMore := len(items) > limit
	if hasMore {
		items = items[:limit]
	}
	var nextCursor string
	if hasMore && len(items) > 0 {
		nextCursor = items[len(items)-1].ID
	}
	series := make([]observerSeriesPoint, 0)
	if !searchOnly && !absoluteHistory {
		seriesRows, err := s.adminDB().QueryContext(ctx, `SELECT DATE_FORMAT(o.received_at,'%Y-%m-%dT%H:00:00Z'),COUNT(*),COUNT(DISTINCT o.observer_id),AVG(o.rssi),AVG(o.snr) FROM observer_observations o`+where+` GROUP BY 1 ORDER BY 1`, args...)
		if err != nil {
			http.Error(w, "Observer-Auswertung nicht verfügbar", 503)
			return
		}
		defer seriesRows.Close()
		for seriesRows.Next() {
			var p observerSeriesPoint
			var ar, as sql.NullFloat64
			if err = seriesRows.Scan(&p.Bucket, &p.Packets, &p.Observers, &ar, &as); err != nil {
				http.Error(w, "Observer-Auswertung nicht verfügbar", 503)
				return
			}
			if ar.Valid {
				p.AverageRSSI = &ar.Float64
			}
			if as.Valid {
				p.AverageSNR = &as.Float64
			}
			series = append(series, p)
		}
		if seriesRows.Err() != nil {
			http.Error(w, "Observer-Auswertung nicht verfügbar", 503)
			return
		}
	}
	retention := 30
	_ = s.adminDB().QueryRowContext(ctx, "SELECT observer_retention_days FROM integration_settings WHERE id=1").Scan(&retention)
	writeJSON(w, map[string]any{"observations": items, "series": series, "filters": map[string]any{"hours": hours, "history_from": historyFrom, "history_to": historyTo, "observer": q.Get("observer"), "source": q.Get("source"), "region": q.Get("region"), "packet_type": q.Get("packet_type"), "route_type": q.Get("route_type"), "scope_state": q.Get("scope_state"), "transport_code1": q.Get("transport_code1"), "min_observers": q.Get("min_observers"), "search": q.Get("search")}, "retention_days": retention, "limit": limit, "has_more": hasMore, "next_cursor": nextCursor})
}
