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
	ID         string   `json:"id"`
	ObserverID string   `json:"observer_id"`
	Region     string   `json:"region"`
	ReceivedAt string   `json:"received_at"`
	ReportedAt string   `json:"reported_at,omitempty"`
	OffsetMs   int64    `json:"offset_ms"`
	RSSI       *float64 `json:"rssi,omitempty"`
	SNR        *float64 `json:"snr,omitempty"`
	RawBytes   int      `json:"raw_bytes"`
}
type pathLocationEvidence struct {
 ReceiptID string `json:"receipt_id"`
 ReceivedAt string `json:"received_at"`
 Latitude float64 `json:"latitude"`
 Longitude float64 `json:"longitude"`
 Role *uint8 `json:"role,omitempty"`
 Prefix string `json:"prefix"`
}
type pathResolutionMatch struct {
	ID string `json:"id"`
	Name string `json:"name,omitempty"`
	PrefixEvidence string `json:"prefix_evidence"`
 Location *pathLocationEvidence `json:"location,omitempty"`
}
type pathHashResolution struct {
	Hash string `json:"hash"`
	State string `json:"state"`
	Matches []pathResolutionMatch `json:"matches"`
}
type observerReceiptComparison struct {
	AnchorID         string            `json:"anchor_id"`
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
	PathResolutions []pathHashResolution `json:"path_resolutions"`
	PathResolutionLimited bool `json:"path_resolution_limited"`
	AdvertNodeID     string            `json:"advert_node_id,omitempty"`
	AdvertRole       *uint8            `json:"advert_role,omitempty"`
	AdvertVerified   *bool             `json:"advert_verified,omitempty"`
	AdvertName       string            `json:"advert_name,omitempty"`
	AdvertLat        *float64          `json:"advert_lat,omitempty"`
	AdvertLon        *float64          `json:"advert_lon,omitempty"`
}

var observerPathHashPattern=regexp.MustCompile(`^([0-9a-f]{2}){1,4}$`)

const observerReceiptWindow = 30
const observerReceiptLimit = 250

func (s *server) registerObserverReceipts(mux *http.ServeMux) {
 mux.HandleFunc("GET /api/admin/observer/scope-candidates", s.protected(s.observerScopeCandidates, false))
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
		AnchorID: strconv.FormatUint(anchorID,10), TimeWindowSecs: observerReceiptWindow,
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
	if traceTag.Valid && traceTag.Int64>=0 && traceTag.Int64<=0xFFFFFFFF {
		v := uint32(traceTag.Int64)
		out.TraceTag = &v
	}
	if json.Unmarshal(pathJSON, &out.PathHashes) != nil {
		out.PathHashes = []string{}
	}
	// Resolve public path prefixes only against Ed25519-verified ADVERT identities.
	// Only ADVERTs received by the anchor time are admissible: later
	// announcements must not retroactively prove an identity at an earlier
	// packet reception. Load one extra row to detect catalog truncation.
	type verifiedPathNode struct{id,name,prefix string}
	verifiedNodes:=[]verifiedPathNode{}
	rows,queryErr:=db.QueryContext(ctx,`SELECT LOWER(HEX(advert_node_hash)),MAX(COALESCE(advert_name,'')),LOWER(HEX(advert_prefix))
		FROM observer_observations WHERE advert_verified=TRUE AND advert_node_hash IS NOT NULL AND advert_prefix IS NOT NULL
		AND received_at BETWEEN DATE_SUB(?,INTERVAL 30 DAY) AND ?
		GROUP BY LOWER(HEX(advert_node_hash)),LOWER(HEX(advert_prefix)) ORDER BY 1,3 LIMIT 5001`,anchor,anchor)
	if queryErr!=nil{return out,queryErr}
	for rows.Next(){var node verifiedPathNode;if queryErr=rows.Scan(&node.id,&node.name,&node.prefix);queryErr!=nil{break};verifiedNodes=append(verifiedNodes,node)}
	scanErr:=rows.Err();rows.Close();if queryErr!=nil{return out,queryErr};if scanErr!=nil{return out,scanErr}
	if len(verifiedNodes)>5000{out.PathResolutionLimited=true;verifiedNodes=verifiedNodes[:5000]}
	// A verified ADVERT without a stored routing prefix is not a mismatch.
	// It could be any observed token; fail closed on unique assertions.
	var noPrefix int
	if err:=db.QueryRowContext(ctx,`SELECT COUNT(DISTINCT advert_node_hash)
		FROM observer_observations WHERE advert_verified=TRUE AND advert_node_hash IS NOT NULL
		AND (advert_prefix IS NULL OR OCTET_LENGTH(advert_prefix)=0)
		AND received_at BETWEEN DATE_SUB(?,INTERVAL 30 DAY) AND ?`,anchor,anchor).Scan(&noPrefix);err!=nil{return out,err}
	for _,hash:=range out.PathHashes{
		normalized:=strings.ToLower(hash)
		entry:=pathHashResolution{Hash:normalized,State:"unknown",Matches:[]pathResolutionMatch{}}
		if !observerPathHashPattern.MatchString(normalized){entry.State="invalid";out.PathResolutions=append(out.PathResolutions,entry);continue}
		exactIDs:=map[string]bool{}
		possibleIDs:=map[string]bool{}
		for _,node:=range verifiedNodes{
			if verifiedPathPrefixMatch(node.prefix,normalized){
				if !exactIDs[node.id]{
					exactIDs[node.id]=true
					if len(entry.Matches)<6{entry.Matches=append(entry.Matches,pathResolutionMatch{ID:node.id,Name:node.name,PrefixEvidence:"full_prefix_match"})}
				}
			}else if verifiedPathPrefixCouldMatch(node.prefix,normalized){
				possibleIDs[node.id]=true
			}
		}
		// A node with both a short and a long ADVERT is only one identity.
		for id:=range exactIDs{delete(possibleIDs,id)}
		// Report short-prefix candidates honestly as possible, never
		// as proven full-key matches.
		for _,node:=range verifiedNodes{
			if possibleIDs[node.id]{
				if len(entry.Matches)<6{entry.Matches=append(entry.Matches,pathResolutionMatch{ID:node.id,Name:node.name,PrefixEvidence:"short_prefix_possible"})}
				delete(possibleIDs,node.id)
			}
		}
		// Visible matches are capped at six; derive the classification
		// from ALL distinct verified/possible candidate identities.
		allCandidates:=map[string]bool{}
		for _,node:=range verifiedNodes{if verifiedPathPrefixCouldMatch(node.prefix,normalized){allCandidates[node.id]=true}}
		possibleTotal:=len(allCandidates)
		if out.PathResolutionLimited{entry.State="limited"}else if possibleTotal>1{entry.State="ambiguous"}else if noPrefix>0 || (possibleTotal==1 && len(exactIDs)==0){entry.State="insufficient_prefix"}else if len(exactIDs)==1{entry.State="unique"}
		out.PathResolutions=append(out.PathResolutions,entry)
	}
	// A candidate point is a historical signed ADVERT, not the radio position
 // of a forwarding node. Never introduce later coordinates or TRACE targets.
 if out.PacketVersion!=nil && *out.PacketVersion==0 && out.PacketType!=nil && *out.PacketType!=9 {
  if err:=attachHistoricalPathLocations(ctx,db,anchor,out.PathResolutions);err!=nil{return out,err}
 }
 start, end := anchor.Add(-observerReceiptWindow*time.Second), anchor.Add(observerReceiptWindow*time.Second)
	if err = db.QueryRowContext(ctx, `SELECT COUNT(*), COUNT(DISTINCT observer_id)
		FROM observer_observations
		WHERE packet_fingerprint=? AND received_at BETWEEN ? AND ?`,
		fingerprint, start, end).Scan(&out.ReceiptCount, &out.ObserverCount); err != nil {
		return out, err
	}
	rows, err = db.QueryContext(ctx, `SELECT id,observer_id,region_code,received_at,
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
		var itemID uint64
		var received time.Time
		var reported sql.NullTime
		var rssi, snr sql.NullFloat64
		if err := rows.Scan(&itemID, &item.ObserverID, &item.Region,
			&received, &reported, &rssi, &snr, &item.RawBytes); err != nil {
			return out, err
		}
		item.ID=strconv.FormatUint(itemID,10)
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
