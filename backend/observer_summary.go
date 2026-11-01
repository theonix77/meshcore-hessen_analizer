package main

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Observer analytics contains SQL aggregates over already authorized and
// persisted metadata; it never decodes or returns raw MeshCore payloads.
// The design compares the Open Source reference projects' analytics concepts
// without copying CoreScope GPL or Beacon AGPL implementation code.
type observerSummary struct {
	Source          string                   `json:"source"`
	WindowHours     int                      `json:"window_hours"`
	MeasuredUntil   string                   `json:"measured_until"`
	Total           int64                    `json:"total_observations"`
	UniqueObservers int64                    `json:"unique_observers"`
	Observers       []observerSummaryNode    `json:"observers"`
	Hourly          []observerSummaryHour    `json:"hourly"`
	PacketTypes     []observerSummaryPacket  `json:"packet_types"`
	Shared          []observerSharedEvidence `json:"shared_observations"`
	SharedTruncated bool `json:"shared_observations_truncated"`
	Diagnostics     []observerDiagnostic     `json:"diagnostics"`
	ScopeProfiles   []observerScopeProfile   `json:"scope_profiles"`
	ObserverPackets []observerPacketProfile  `json:"observer_packet_profiles"`
	PathProfiles    []observerPathProfile    `json:"path_profiles"`
	RepeatCandidates []observerRepeatCandidate `json:"repeat_candidates"`
	RepeatTruncated bool `json:"repeat_candidates_truncated"`
	TraceProfiles []observerTraceProfile `json:"trace_profiles"`
	TraceTruncated bool `json:"trace_profiles_truncated"`
	CatalogLimits observerCatalogLimits `json:"catalog_limits"`
}
type observerCatalogLimits struct {
 Observers bool `json:"observers"`
 PacketTypes bool `json:"packet_types"`
 PathProfiles bool `json:"path_profiles"`
 ObserverPackets bool `json:"observer_packet_profiles"`
 ScopeProfiles bool `json:"scope_profiles"`
}
type observerPathProfile struct {
	LatestObservationID string `json:"latest_observation_id"`
	HashSize   *uint8 `json:"hash_size,omitempty"`
	HopCount   *uint8 `json:"hop_count,omitempty"`
	PacketType *uint8 `json:"packet_type,omitempty"`
	RouteType  *uint8 `json:"route_type,omitempty"`
	Count      int64  `json:"count"`
	Observers  int64  `json:"observers"`
}
type observerTraceProfile struct {
	TraceTag uint32 `json:"trace_tag"`
	FirstSeen string `json:"first_seen"`
	LastSeen string `json:"last_seen"`
	Observations int64 `json:"observations"`
	Observers int64 `json:"observers"`
	PathVariants int64 `json:"path_variants"`
	MaxHops *uint8 `json:"max_hops,omitempty"`
	AverageRSSI *float64 `json:"average_rssi,omitempty"`
	AverageSNR *float64 `json:"average_snr,omitempty"`
	LatestObservationID string `json:"latest_observation_id"`
}
type observerRepeatCandidate struct {
	LatestObservationID string `json:"latest_observation_id"`
	ObserverID  string   `json:"observer_id"`
	Fingerprint string   `json:"packet_fingerprint"`
	FirstSeen   string   `json:"first_seen"`
	LastSeen    string   `json:"last_seen"`
	Receipts    int64    `json:"receipts"`
	AverageRSSI *float64 `json:"average_rssi,omitempty"`
	AverageSNR  *float64 `json:"average_snr,omitempty"`
}
type observerPacketProfile struct {
	ObserverID  string   `json:"observer_id"`
	Region      string   `json:"region"`
	PacketType  *uint8   `json:"packet_type,omitempty"`
	RouteType   *uint8   `json:"route_type,omitempty"`
	Count       int64    `json:"count"`
	AverageRSSI *float64 `json:"average_rssi,omitempty"`
	AverageSNR  *float64 `json:"average_snr,omitempty"`
}
type observerScopeProfile struct {
	LatestObservationID string `json:"latest_observation_id"`
	ScopeState     string   `json:"scope_state"`
	TransportCode1 string   `json:"transport_code1,omitempty"`
	RouteType      *uint8   `json:"route_type,omitempty"`
	Count          int64    `json:"count"`
	Observers      int64    `json:"observers"`
	AverageRSSI    *float64 `json:"average_rssi,omitempty"`
	AverageSNR     *float64 `json:"average_snr,omitempty"`
}
type observerDiagnostic struct {
	Code     string `json:"code"`
	Severity string `json:"severity"`
	Count    int64  `json:"count"`
	Message  string `json:"message"`
	Evidence string `json:"evidence"`
}
type observerSummaryNode struct {
	ObserverID           string   `json:"observer_id"`
	Region               string   `json:"region"`
	Count                int64    `json:"count"`
	LastSeen             string   `json:"last_seen"`
	AvgRSSI              *float64 `json:"avg_rssi,omitempty"`
	AvgSNR               *float64 `json:"avg_snr,omitempty"`
	ReceptionState       string   `json:"reception_state"`
	ClockSamples         int64    `json:"clock_samples"`
	AverageClockOffsetMs *float64 `json:"average_clock_offset_ms,omitempty"`
}
type observerSummaryHour struct {
	Hour    string   `json:"hour"`
	Count   int64    `json:"count"`
	AvgRSSI *float64 `json:"avg_rssi,omitempty"`
	AvgSNR  *float64 `json:"avg_snr,omitempty"`
}
type observerSummaryPacket struct {
	PacketType *uint8 `json:"packet_type,omitempty"`
	RouteType  *uint8 `json:"route_type,omitempty"`
	Count      int64  `json:"count"`
}
type observerSharedEvidence struct {
	LatestObservationID string `json:"latest_observation_id"`
	Fingerprint string `json:"packet_fingerprint"`
	TimeBucket  string `json:"time_bucket"`
	Observers   int64  `json:"observers"`
	Receipts    int64  `json:"receipts"`
}

func observerSummaryHours(raw string) (int, error) {
	if raw == "" {
		return 24, nil
	}
	n, err := strconv.Atoi(raw)
	if err != nil {
		return 0, errors.New("Ungültiger Zeitbereich")
	}
	switch n {
	case 1, 6, 24, 168:
		return n, nil
	default:
		return 0, errors.New("Zeitbereich muss 1, 6, 24 oder 168 Stunden betragen")
	}
}

func sqlFloatOrNil(v sql.NullFloat64) *float64 {
	if !v.Valid {
		return nil
	}
	val := v.Float64
	return &val
}
func sqlByteOrNil(v sql.NullInt64) *uint8 {
	if !v.Valid || v.Int64 < 0 || v.Int64 > 255 {
		return nil
	}
	result := uint8(v.Int64)
	return &result
}

func (s *server) registerObserverSummary(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/admin/observer/summary", s.protected(func(w http.ResponseWriter, r *http.Request, sess adminSession) {
		if sess.role != "admin" {
			http.Error(w, "Nicht berechtigt", http.StatusForbidden)
			return
		}
		hours, err := observerSummaryHours(r.URL.Query().Get("hours"))
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
		defer cancel()
		summary, err := loadObserverSummary(ctx, s.adminDB(), hours)
		if err != nil {
			http.Error(w, "Observer-Statistik nicht verfügbar", http.StatusServiceUnavailable)
			return
		}
		writeJSON(w, summary)
	}, false))
}

// Bounded, aggregate-only reads; 30 s buckets are a conservative
// heuristic for near-simultaneous observation, never a path/delivery proof.
func loadObserverSummary(ctx context.Context, db *sql.DB, hours int) (observerSummary, error) {
	res := observerSummary{
		Source: "admin_observer_metadata", WindowHours: hours,
		MeasuredUntil: time.Now().UTC().Format(time.RFC3339Nano),
		Observers:     []observerSummaryNode{}, Hourly: []observerSummaryHour{},
		PacketTypes: []observerSummaryPacket{}, Shared: []observerSharedEvidence{}, Diagnostics: []observerDiagnostic{}, ScopeProfiles: []observerScopeProfile{},
		ObserverPackets: []observerPacketProfile{}, PathProfiles: []observerPathProfile{}, RepeatCandidates: []observerRepeatCandidate{}, TraceProfiles: []observerTraceProfile{},
	}
	if _, err := observerSummaryHours(strconv.Itoa(hours)); err != nil {
		return res, err
	}
	since := time.Now().UTC().Add(-time.Duration(hours) * time.Hour)
	if err := db.QueryRowContext(ctx, `SELECT COUNT(*),COUNT(DISTINCT observer_id)
		FROM observer_observations WHERE received_at>=?`, since).
		Scan(&res.Total, &res.UniqueObservers); err != nil {
		return res, err
	}
	rows, err := db.QueryContext(ctx, `SELECT observer_id,region_code,COUNT(*),MAX(received_at),
		AVG(rssi),AVG(snr),SUM(reported_at IS NOT NULL),AVG(TIMESTAMPDIFF(MICROSECOND,reported_at,received_at)/1000.0) FROM observer_observations
		WHERE received_at>=? GROUP BY observer_id,region_code
		ORDER BY COUNT(*) DESC,observer_id LIMIT 101`, since)
	if err != nil {
		return res, err
	}
	for rows.Next() {
		var v observerSummaryNode
		var last time.Time
		var rssi, snr, clockOffset sql.NullFloat64
		if err = rows.Scan(&v.ObserverID, &v.Region, &v.Count, &last, &rssi, &snr, &v.ClockSamples, &clockOffset); err != nil {
			break
		}
		v.LastSeen = last.UTC().Format(time.RFC3339Nano)
		v.AvgRSSI = sqlFloatOrNil(rssi)
		v.AvgSNR = sqlFloatOrNil(snr)
		v.AverageClockOffsetMs = sqlFloatOrNil(clockOffset)
		age := time.Since(last.UTC())
		switch {
		case age <= 5*time.Minute:
			v.ReceptionState = "empfang_aktuell"
		case age <= 30*time.Minute:
			v.ReceptionState = "empfang_veraltet"
		default:
			v.ReceptionState = "keine_juengere_beobachtung"
		}
		if len(res.Observers)>=100 {res.CatalogLimits.Observers=true;continue}
		res.Observers = append(res.Observers, v)
	}
	scanErr := rows.Err()
	rows.Close()
	if err != nil {
		return res, err
	}
	if scanErr != nil {
		return res, scanErr
	}

	rows, err = db.QueryContext(ctx, `SELECT DATE_FORMAT(received_at,'%Y-%m-%dT%H:00:00Z'),
		COUNT(*),AVG(rssi),AVG(snr) FROM observer_observations
		WHERE received_at>=? GROUP BY DATE_FORMAT(received_at,'%Y-%m-%dT%H:00:00Z')
		ORDER BY MIN(received_at) ASC LIMIT 169`, since)
	if err != nil {
		return res, err
	}
	for rows.Next() {
		var v observerSummaryHour
		var rssi, snr sql.NullFloat64
		if err = rows.Scan(&v.Hour, &v.Count, &rssi, &snr); err != nil {
			break
		}
		v.AvgRSSI = sqlFloatOrNil(rssi)
		v.AvgSNR = sqlFloatOrNil(snr)
		res.Hourly = append(res.Hourly, v)
	}
	scanErr = rows.Err()
	rows.Close()
	if err != nil {
		return res, err
	}
	if scanErr != nil {
		return res, scanErr
	}

	rows, err = db.QueryContext(ctx, `SELECT packet_type,route_type,COUNT(*)
		FROM observer_observations WHERE received_at>=?
		GROUP BY packet_type,route_type ORDER BY COUNT(*) DESC LIMIT 65`, since)
	if err != nil {
		return res, err
	}
	for rows.Next() {
		var v observerSummaryPacket
		var packetType, routeType sql.NullInt64
		if err = rows.Scan(&packetType, &routeType, &v.Count); err != nil {
			break
		}
		v.PacketType = sqlByteOrNil(packetType)
		v.RouteType = sqlByteOrNil(routeType)
		if len(res.PacketTypes)>=64 {res.CatalogLimits.PacketTypes=true;continue}
		res.PacketTypes = append(res.PacketTypes, v)
	}
	scanErr = rows.Err()
	rows.Close()
	if err != nil {
		return res, err
	}
	if scanErr != nil {
		return res, scanErr
	}

	rows, err = db.QueryContext(ctx, `SELECT hash_size,hop_count,packet_type,route_type,COUNT(*),COUNT(DISTINCT observer_id),MAX(id)
		FROM observer_observations WHERE received_at>=?
		GROUP BY hash_size,hop_count,packet_type,route_type
		ORDER BY COUNT(*) DESC LIMIT 257`, since)
	if err != nil {
		return res, err
	}
	for rows.Next() {
		var x observerPathProfile
		var hashSize, hopCount, packetType, routeType sql.NullInt64
		var latestReceiptID uint64
		if err = rows.Scan(&hashSize, &hopCount, &packetType, &routeType, &x.Count, &x.Observers, &latestReceiptID); err != nil {
			break
		}
		x.HashSize = sqlByteOrNil(hashSize)
		x.HopCount = sqlByteOrNil(hopCount)
		x.PacketType = sqlByteOrNil(packetType)
		x.RouteType = sqlByteOrNil(routeType)
		x.LatestObservationID=strconv.FormatUint(latestReceiptID,10)
		if len(res.PathProfiles)>=256 {res.CatalogLimits.PathProfiles=true;continue}
		res.PathProfiles = append(res.PathProfiles, x)
	}
	scanErr = rows.Err()
	rows.Close()
	if err != nil {
		return res, err
	}
	if scanErr != nil {
		return res, scanErr
	}

	// TRACE tags are protocol correlation identifiers, not sender identities.
	// Aggregate only stored public routing metadata and retain one bounded
	// receipt ID as the drill-down entry into the shared packet evidence view.
	rows, err = db.QueryContext(ctx, `SELECT trace_tag,MIN(received_at),MAX(received_at),COUNT(*),
		COUNT(DISTINCT observer_id),COUNT(DISTINCT COALESCE(CAST(path_hashes AS CHAR),'[]')),
		MAX(hop_count),AVG(rssi),AVG(snr),MAX(id)
		FROM observer_observations WHERE received_at>=? AND trace_tag BETWEEN 0 AND 4294967295
		GROUP BY trace_tag ORDER BY MAX(received_at) DESC LIMIT 101`, since)
	if err != nil { return res, err }
	for rows.Next() {
		var x observerTraceProfile
		var first,last time.Time
		var maxHops sql.NullInt64
		var ar,as sql.NullFloat64
		var latestID uint64
		if err=rows.Scan(&x.TraceTag,&first,&last,&x.Observations,&x.Observers,&x.PathVariants,&maxHops,&ar,&as,&latestID);err!=nil{break}
		x.LatestObservationID=strconv.FormatUint(latestID,10)
		x.FirstSeen=first.UTC().Format(time.RFC3339Nano)
		x.LastSeen=last.UTC().Format(time.RFC3339Nano)
		x.MaxHops=sqlByteOrNil(maxHops)
		x.AverageRSSI=sqlFloatOrNil(ar);x.AverageSNR=sqlFloatOrNil(as)
		if len(res.TraceProfiles)>=100 {res.TraceTruncated=true;continue}
		res.TraceProfiles=append(res.TraceProfiles,x)
	}
	scanErr=rows.Err();rows.Close()
	if err!=nil{return res,err};if scanErr!=nil{return res,scanErr}

	// Repeated full-frame fingerprints at one observer in the same 30-second
	// bucket are reception/retry candidates only. They do not prove that a
	// repeater retransmitted a frame or that two rows are one RF event.
	rows, err = db.QueryContext(ctx, `SELECT observer_id,LEFT(LOWER(HEX(packet_fingerprint)),16),
		DATE_FORMAT(MIN(received_at),'%Y-%m-%dT%H:%i:%sZ'),DATE_FORMAT(MAX(received_at),'%Y-%m-%dT%H:%i:%sZ'),
		COUNT(*),AVG(rssi),AVG(snr),MAX(id)
		FROM observer_observations WHERE received_at>=?
		GROUP BY observer_id,packet_fingerprint,FLOOR(UNIX_TIMESTAMP(received_at)/30)
		HAVING COUNT(*)>1 ORDER BY MAX(received_at) DESC LIMIT 101`, since)
	if err != nil {
		return res, err
	}
	for rows.Next() {
		var x observerRepeatCandidate
		var ar, as sql.NullFloat64
		var latestReceiptID uint64
		if err = rows.Scan(&x.ObserverID, &x.Fingerprint, &x.FirstSeen, &x.LastSeen, &x.Receipts, &ar, &as, &latestReceiptID); err != nil {
			break
		}
		x.AverageRSSI = sqlFloatOrNil(ar)
		x.AverageSNR = sqlFloatOrNil(as)
		x.LatestObservationID = strconv.FormatUint(latestReceiptID,10)
		if len(res.RepeatCandidates)>=100 {res.RepeatTruncated=true;continue}
		res.RepeatCandidates = append(res.RepeatCandidates, x)
	}
	scanErr = rows.Err()
	rows.Close()
	if err != nil {
		return res, err
	}
	if scanErr != nil {
		return res, scanErr
	}

	rows, err = db.QueryContext(ctx, `SELECT observer_id,region_code,packet_type,route_type,COUNT(*),AVG(rssi),AVG(snr) FROM observer_observations WHERE received_at>=? GROUP BY observer_id,region_code,packet_type,route_type ORDER BY observer_id,COUNT(*) DESC LIMIT 1001`, since)
	if err != nil {
		return res, err
	}
	for rows.Next() {
		var x observerPacketProfile
		var packetType, routeType sql.NullInt64
		var ar, as sql.NullFloat64
		if err = rows.Scan(&x.ObserverID, &x.Region, &packetType, &routeType, &x.Count, &ar, &as); err != nil {
			break
		}
		x.PacketType = sqlByteOrNil(packetType)
		x.RouteType = sqlByteOrNil(routeType)
		x.AverageRSSI = sqlFloatOrNil(ar)
		x.AverageSNR = sqlFloatOrNil(as)
		if len(res.ObserverPackets)>=1000 {res.CatalogLimits.ObserverPackets=true;continue}
		res.ObserverPackets = append(res.ObserverPackets, x)
	}
	scanErr = rows.Err()
	rows.Close()
	if err != nil {
		return res, err
	}
	if scanErr != nil {
		return res, scanErr
	}

	// Same full SHA-256 fingerprint in one 30-second time bucket means
	// multiple observers claim receipt, NOT that any station forwarded it.
	rows, err = db.QueryContext(ctx, `SELECT LEFT(HEX(packet_fingerprint),16),
		DATE_FORMAT(MIN(received_at),'%Y-%m-%dT%H:%i:%sZ'),
		COUNT(DISTINCT observer_id),COUNT(*),MAX(id)
		FROM observer_observations WHERE received_at>=?
		GROUP BY packet_fingerprint,FLOOR(UNIX_TIMESTAMP(received_at)/30)
		HAVING COUNT(DISTINCT observer_id)>1
		ORDER BY MAX(received_at) DESC LIMIT 51`, since)
	if err != nil {
		return res, err
	}
	for rows.Next() {
		var v observerSharedEvidence
		var latestReceiptID uint64
		if err = rows.Scan(&v.Fingerprint, &v.TimeBucket, &v.Observers, &v.Receipts, &latestReceiptID); err != nil {
			break
		}
		v.Fingerprint = strings.ToLower(v.Fingerprint)
		v.LatestObservationID = strconv.FormatUint(latestReceiptID,10)
		if len(res.Shared)>=50 {res.SharedTruncated=true;continue}
		res.Shared = append(res.Shared, v)
	}
	scanErr = rows.Err()
	rows.Close()
	if err != nil {
		return res, err
	}
	if scanErr != nil {
		return res, scanErr
	}
	rows, err = db.QueryContext(ctx, `SELECT scope_state,COALESCE(LOWER(HEX(transport_code1)),''),route_type,COUNT(*),COUNT(DISTINCT observer_id),AVG(rssi),AVG(snr),MAX(id) FROM observer_observations WHERE received_at>=? GROUP BY scope_state,transport_code1,route_type ORDER BY COUNT(*) DESC LIMIT 129`, since)
	if err != nil {
		return res, err
	}
	for rows.Next() {
		var x observerScopeProfile
		var route sql.NullInt64
		var ar, as sql.NullFloat64
		var latestReceiptID uint64
		if err = rows.Scan(&x.ScopeState, &x.TransportCode1, &route, &x.Count, &x.Observers, &ar, &as, &latestReceiptID); err != nil {
			break
		}
		// Nullable or out-of-range SQL route types are unknown, never
		// silently interpreted as Flood=0 through uint8 wrap/default.
		x.RouteType = sqlByteOrNil(route)
		x.AverageRSSI = sqlFloatOrNil(ar)
		x.AverageSNR = sqlFloatOrNil(as)
		x.LatestObservationID=strconv.FormatUint(latestReceiptID,10)
		if len(res.ScopeProfiles)>=128 {res.CatalogLimits.ScopeProfiles=true;continue}
		res.ScopeProfiles = append(res.ScopeProfiles, x)
	}
	scanErr = rows.Err()
	rows.Close()
	if err != nil {
		return res, err
	}
	if scanErr != nil {
		return res, scanErr
	}
	var invalidTrace int64
	if err:=db.QueryRowContext(ctx,`SELECT COUNT(*) FROM observer_observations
		WHERE received_at>=? AND trace_tag>4294967295`,since).Scan(&invalidTrace);err!=nil{return res,err}
	var unresolved, collisions int64
	if err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM observer_observations WHERE received_at>=? AND scope_state='unresolved'`, since).Scan(&unresolved); err != nil {
		return res, err
	}
	// Match the network explorer's overlapping-prefix semantics. A different
	// ADVERT prefix width must not silently disappear from this audit.
	// Fetch one extra unique row so a limited catalog never claims an exact
	// total. These values remain public signed-ADVERT metadata only.
	prefixRows, prefixErr := db.QueryContext(ctx,`SELECT DISTINCT LOWER(HEX(advert_prefix)),LOWER(HEX(advert_node_hash))
		FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE
		AND advert_prefix IS NOT NULL AND advert_node_hash IS NOT NULL
		ORDER BY 1,2 LIMIT 5001`,since)
	if prefixErr!=nil{return res,prefixErr}
	prefixNodes:=map[string]map[string]bool{}
	prefixCount:=0
	for prefixRows.Next(){
		var prefix,id string
		if prefixErr=prefixRows.Scan(&prefix,&id);prefixErr!=nil{break}
		prefixCount++
		if prefixCount>5000{break}
		if prefixNodes[prefix]==nil{prefixNodes[prefix]=map[string]bool{}}
		prefixNodes[prefix][id]=true
	}
	prefixScanErr:=prefixRows.Err()
	prefixRows.Close()
	if prefixErr!=nil{return res,prefixErr}
	if prefixScanErr!=nil{return res,prefixScanErr}
	collisions=int64(len(observedPrefixCollisionGroups(prefixNodes)))
	collisionCatalogLimited:=prefixCount>5000
	var stale, clockSkew int64
	for _, observer := range res.Observers {
		if observer.ReceptionState != "empfang_aktuell" {
			stale++
		}
		if observer.AverageClockOffsetMs != nil && (*observer.AverageClockOffsetMs > 300000 || *observer.AverageClockOffsetMs < -300000) {
			clockSkew++
		}
	}
	if res.Total == 0 {
		res.Diagnostics = append(res.Diagnostics, observerDiagnostic{Code: "NO_DATA", Severity: "info", Message: "Keine Beobachtungen im gewählten Zeitraum.", Evidence: "Ohne Empfangsdaten ist keine Netzaussage möglich."})
	}
	if stale > 0 {
		res.Diagnostics = append(res.Diagnostics, observerDiagnostic{Code: "STALE_RECEPTION", Severity: "warning", Count: stale, Message: "Bei Observern fehlt ein aktueller Empfangsbeleg.", Evidence: "Dies ist kein Beweis für einen Geräte- oder Verbindungsausfall."})
	}
	if invalidTrace>0 {
		res.Diagnostics=append(res.Diagnostics,observerDiagnostic{Code:"INVALID_TRACE_TAG",Severity:"warning",Count:invalidTrace,
			Message:"Gespeicherte TRACE-Tags außerhalb der zulässigen 32-Bit-Breite wurden aus der TRACE-Auswertung ausgeschlossen.",
			Evidence:"Der Rohdatensatz bleibt erhalten; ein ungültiger Wert wird nicht auf einen scheinbar gültigen Tag gekürzt."})
	}
	if unresolved > 0 {
		res.Diagnostics = append(res.Diagnostics, observerDiagnostic{Code: "UNRESOLVED_SCOPE", Severity: "warning", Count: unresolved, Message: "Transportierte Pakete besitzen keine eindeutig aufgelöste Scope-Bezeichnung.", Evidence: "Öffentliche Transportcodes sind vorhanden; Regions-/Kanalschlüssel werden nicht gespeichert."})
	}
	if clockSkew > 0 {
		res.Diagnostics = append(res.Diagnostics, observerDiagnostic{Code: "CLOCK_SKEW", Severity: "warning", Count: clockSkew, Message: "Observer-Meldezeiten weichen im Mittel um mehr als fünf Minuten von der Serverempfangszeit ab.", Evidence: "Ausgewertet werden nur Pakete mit verwertbarem gemeldetem Zeitstempel."})
	}
	if collisionCatalogLimited {
		res.Diagnostics=append(res.Diagnostics,observerDiagnostic{Code:"HASH_AMBIGUITY_LIMITED",Severity:"warning",Count:collisions,
			Message:"Der Hashkollisionskatalog ist auf 5.000 verifizierte Präfix/Node-Paare begrenzt; auch keine angezeigte Kollision ist kein vollständiger Identitätsnachweis.",
			Evidence:"Nur sicher gespeicherte ADVERT-Präfixe wurden verglichen. Alle weiteren Kandidaten bleiben unbekannt."})
	} else if collisions>0 {
		res.Diagnostics=append(res.Diagnostics,observerDiagnostic{Code:"HASH_AMBIGUITY",Severity:"warning",Count:collisions,
			Message:"Öffentliche Routinghashpräfixe überlappen für mehrere pseudonymisierte Nodes, auch bei unterschiedlichen Präfixbreiten.",
			Evidence:"Nur im vollständig durchsuchten Zeitraum vorhandene signaturgeprüfte ADVERT-Präfixe; keine Funksender- oder Linkbestätigung."})
	}
	return res, nil
}
