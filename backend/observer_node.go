package main

import (
	"context"
	"database/sql"
	"errors"
	"encoding/json"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

var publicNodeIDPattern = regexp.MustCompile(`^[0-9a-f]{64}$`)

type nodeObserverPerspective struct {
	ObserverID  string   `json:"observer_id"`
	Region      string   `json:"region"`
	Count       int      `json:"count"`
	LastSeen    string   `json:"last_seen"`
	AverageRSSI *float64 `json:"average_rssi,omitempty"`
	AverageSNR  *float64 `json:"average_snr,omitempty"`
}
type nodeReachRegion struct {
	Region       string   `json:"region"`
	Observers    int      `json:"observers"`
	Observations int      `json:"observations"`
	FirstSeen    string   `json:"first_seen"`
	LastSeen     string   `json:"last_seen"`
	AverageRSSI  *float64 `json:"average_rssi,omitempty"`
	AverageSNR   *float64 `json:"average_snr,omitempty"`
}
type nodeTimelinePoint struct {
	Hour        string   `json:"hour"`
	Count       int      `json:"count"`
	Observers   int      `json:"observers"`
	AverageRSSI *float64 `json:"average_rssi,omitempty"`
	AverageSNR  *float64 `json:"average_snr,omitempty"`
}
type nodePacketEvidence struct {
	ID          string   `json:"id"`
	ObserverID  string   `json:"observer_id"`
	ReceivedAt  string   `json:"received_at"`
	Fingerprint string   `json:"packet_fingerprint"`
	RouteType   *uint8   `json:"route_type,omitempty"`
	RSSI        *float64 `json:"rssi,omitempty"`
	SNR         *float64 `json:"snr,omitempty"`
}
type nodePathStat struct {
	Path         []string `json:"path"`
	Observations int      `json:"observations"`
	LastSeen     string   `json:"last_seen"`
	Hop          int      `json:"hop"`
	Ambiguous    bool     `json:"ambiguous"`
}
type nodeHeatmapCell struct {
	DayOfWeek int `json:"day_of_week"`
	Hour      int `json:"hour"`
	Count     int `json:"count"`
}
type nodeHopBucket struct {
	Hop          int `json:"hop"`
	Observations int `json:"observations"`
}
type nodeAnalyticsSummary struct {
	ObservedHours      int      `json:"observed_hours"`
	WindowHours        int      `json:"window_hours"`
	AdvertAvailability *float64 `json:"advert_availability_pct,omitempty"`
	AveragePerDay      float64  `json:"average_adverts_per_day"`
	LongestSilenceMS   int64    `json:"longest_silence_ms"`
}
type observerNodeDetail struct {
	Source           string                    `json:"source"`
	ID               string                    `json:"id"`
	Prefix           string                    `json:"prefix"`
	Role             uint8                     `json:"role"`
	FirstSeen        string                    `json:"first_seen"`
	LastSeen         string                    `json:"last_seen"`
	Observations     int                       `json:"observations"`
	Observers        int                       `json:"observers"`
	PrefixIdentities int                       `json:"prefix_identities"`
	PrefixEvidenceIncomplete bool `json:"prefix_evidence_incomplete"`
	Perspectives     []nodeObserverPerspective `json:"observer_perspectives"`
	ReachRegions     []nodeReachRegion          `json:"reach_regions"`
	RecentPackets    []nodePacketEvidence       `json:"recent_packets"`
	RecentPacketsTruncated bool                  `json:"recent_packets_truncated"`
	Timeline         []nodeTimelinePoint       `json:"timeline"`
	Evidence         string                    `json:"evidence"`
	Name             string                    `json:"name,omitempty"`
	Latitude         *float64                  `json:"latitude,omitempty"`
	Longitude        *float64                  `json:"longitude,omitempty"`
	Paths            []nodePathStat            `json:"paths"`
	PathsTruncated   bool                      `json:"paths_truncated"`
	Heatmap          []nodeHeatmapCell         `json:"uptime_heatmap"`
	HopDistribution  []nodeHopBucket           `json:"hop_distribution"`
	Analytics        nodeAnalyticsSummary      `json:"analytics"`
}

func (s *server) observerNodeDetail(w http.ResponseWriter, r *http.Request, _ adminSession) {
	id := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("id")))
	if !publicNodeIDPattern.MatchString(id) {
		http.Error(w, "Ungültige pseudonymisierte Knotenkennung", 400)
		return
	}
	hours, e := strconv.Atoi(r.URL.Query().Get("hours"))
	if e != nil || hours == 0 {
		hours = 168
	}
	if hours < 1 || hours > 720 {
		http.Error(w, "Zeitraum muss zwischen 1 und 720 Stunden liegen", 400)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
	defer cancel()
	since := time.Now().UTC().Add(-time.Duration(hours) * time.Hour)
	out := observerNodeDetail{Source: "authorized_observer_public_metadata", ID: id, Perspectives: []nodeObserverPerspective{}, ReachRegions: []nodeReachRegion{}, RecentPackets: []nodePacketEvidence{}, Timeline: []nodeTimelinePoint{}, Paths: []nodePathStat{}, Heatmap: []nodeHeatmapCell{}, HopDistribution: []nodeHopBucket{}, Evidence: "Öffentlich ausgesendete ADVERT-Metadaten und tatsächliche Observer-Empfänge; Verfügbarkeit bezeichnet ausschließlich Stunden mit empfangenem ADVERT und ist kein Online-, Standort-, Zustell- oder Weiterleitungsbeleg."}
	var first, last sql.NullTime
	var prefix string
	// A single verified Ed25519 identity may be observed with several path
	// hash widths and advertised roles. Grouping by advert_prefix/advert_role
	// made the totals depend on an arbitrary first SQL group.
	e = s.adminDB().QueryRowContext(ctx, `SELECT MIN(received_at),MAX(received_at),COUNT(*),COUNT(DISTINCT observer_id) FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND LOWER(HEX(advert_node_hash))=?`, since, id).Scan(&first, &last, &out.Observations, &out.Observers)
	if e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	// Aggregate COUNT always yields one row, even for an unknown identity.
	if out.Observations==0 || !first.Valid || !last.Valid {
		http.Error(w, "Knoten im gewählten Zeitraum nicht gefunden", 404)
		return
	}
	// Choose the longest actually verified public-key prefix, so a
	// shorter received ADVERT cannot hide 2-/3-byte path evidence. Never
	// extend the prefix beyond bytes provided by a signed packet.
	e = s.adminDB().QueryRowContext(ctx, `SELECT LOWER(HEX(advert_prefix)) FROM observer_observations
		WHERE received_at>=? AND advert_verified=TRUE AND LOWER(HEX(advert_node_hash))=? AND advert_prefix IS NOT NULL
		AND OCTET_LENGTH(advert_prefix) BETWEEN 1 AND 3
		ORDER BY OCTET_LENGTH(advert_prefix) DESC,received_at DESC LIMIT 1`, since, id).Scan(&prefix)
	if e!=nil && !errors.Is(e,sql.ErrNoRows) {
		http.Error(w,"Knotenpräfix nicht verfügbar",503)
		return
	}
	// A signature-verified ADVERT can have a zero-byte routing hash.
	// Preserve its public reception profile instead of returning HTTP 503;
	// path attribution must remain empty until public prefix evidence exists.
	if errors.Is(e,sql.ErrNoRows) {prefix=""}
	if len(prefix)>6 || len(prefix)%2!=0 {
		http.Error(w,"Knotenpräfix ungültig",503)
		return
	}
	out.Prefix = prefix
	out.FirstSeen = first.Time.UTC().Format(time.RFC3339Nano)
	out.LastSeen = last.Time.UTC().Format(time.RFC3339Nano)
	var name sql.NullString
	var lat, lon sql.NullFloat64
	if e = s.adminDB().QueryRowContext(ctx, `SELECT advert_name,advert_lat,advert_lon,COALESCE(CASE WHEN advert_role BETWEEN 0 AND 255 THEN advert_role ELSE 255 END,255) FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND LOWER(HEX(advert_node_hash))=? ORDER BY received_at DESC LIMIT 1`, since, id).Scan(&name, &lat, &lon, &out.Role); e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	out.Name, out.Latitude, out.Longitude = name.String, sqlFloatOrNil(lat), sqlFloatOrNil(lon)
	// Count all candidates for each actual path-hash width. A shorter
	// verified ADVERT prefix is an unresolved candidate for a longer hash;
	// never claim that a longer hop hash uniquely names one transmitter.
	prefixCandidateCounts := map[string]int{}
	for width:=2;width<=len(prefix);width+=2 {
		token:=prefix[:width]
		var candidates int
		if e = s.adminDB().QueryRowContext(ctx,`SELECT COUNT(DISTINCT advert_node_hash)
			FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND advert_prefix IS NOT NULL
			AND (LOWER(HEX(advert_prefix)) LIKE CONCAT(?,'%') OR ? LIKE CONCAT(LOWER(HEX(advert_prefix)),'%'))`,
			since,token,token).Scan(&candidates);e!=nil{
			http.Error(w,"Knotenpräfixkandidaten nicht verfügbar",503)
			return
		}
		prefixCandidateCounts[token]=candidates
	}
	if prefix!="" {out.PrefixIdentities=prefixCandidateCounts[prefix[:2]]}
	// A signed ADVERT without routing-prefix bytes cannot be ruled out
	// as another identity in any observed route. Suppress definitive hop
	// attribution rather than interpreting a missing key as a mismatch.
	var missingPrefixNodes int
	if e=s.adminDB().QueryRowContext(ctx,`SELECT COUNT(DISTINCT advert_node_hash)
		FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND advert_node_hash IS NOT NULL
		AND (advert_prefix IS NULL OR OCTET_LENGTH(advert_prefix)=0)`,since).Scan(&missingPrefixNodes);e!=nil{
		http.Error(w,"Knotenpräfixkatalog nicht verfügbar",503)
		return
	}
	out.PrefixEvidenceIncomplete=missingPrefixNodes>0
	if out.PrefixEvidenceIncomplete {
		out.Evidence+=" Verifizierte ADVERTs ohne öffentlichen Routingpräfix verhindern eindeutige Hop-Identitätsaussagen."
	}
	rows, e := s.adminDB().QueryContext(ctx, `SELECT observer_id,region_code,COUNT(*),MAX(received_at),AVG(rssi),AVG(snr) FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND LOWER(HEX(advert_node_hash)) LIKE CONCAT(?,'%') GROUP BY observer_id,region_code ORDER BY COUNT(*) DESC,observer_id LIMIT 200`, since, id)
	if e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	for rows.Next() {
		var x nodeObserverPerspective
		var at time.Time
		var ar, as sql.NullFloat64
		if e = rows.Scan(&x.ObserverID, &x.Region, &x.Count, &at, &ar, &as); e != nil {
			break
		}
		x.LastSeen = at.UTC().Format(time.RFC3339Nano)
		x.AverageRSSI = sqlFloatOrNil(ar)
		x.AverageSNR = sqlFloatOrNil(as)
		out.Perspectives = append(out.Perspectives, x)
	}
	scanErr := rows.Err()
	rows.Close()
	if e != nil || scanErr != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	rows, e = s.adminDB().QueryContext(ctx, `SELECT region_code,COUNT(DISTINCT observer_id),COUNT(*),MIN(received_at),MAX(received_at),AVG(rssi),AVG(snr)
		FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND LOWER(HEX(advert_node_hash))=?
		GROUP BY region_code ORDER BY COUNT(*) DESC,region_code LIMIT 100`, since, id)
	if e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	for rows.Next() {
		var x nodeReachRegion
		var firstAt, lastAt time.Time
		var ar, as sql.NullFloat64
		if e = rows.Scan(&x.Region, &x.Observers, &x.Observations, &firstAt, &lastAt, &ar, &as); e != nil {
			break
		}
		x.FirstSeen = firstAt.UTC().Format(time.RFC3339Nano)
		x.LastSeen = lastAt.UTC().Format(time.RFC3339Nano)
		x.AverageRSSI = sqlFloatOrNil(ar)
		x.AverageSNR = sqlFloatOrNil(as)
		out.ReachRegions = append(out.ReachRegions, x)
	}
	scanErr = rows.Err()
	rows.Close()
	if e != nil || scanErr != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	rows, e = s.adminDB().QueryContext(ctx, `SELECT id,observer_id,received_at,LOWER(HEX(packet_fingerprint)),route_type,rssi,snr
		FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND LOWER(HEX(advert_node_hash))=?
		ORDER BY received_at DESC,id DESC LIMIT 51`, since, id)
	if e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	for rows.Next() {
		var x nodePacketEvidence
		var packetID uint64
		var at time.Time
		var route sql.NullInt64
		var ar, as sql.NullFloat64
		if e = rows.Scan(&packetID, &x.ObserverID, &at, &x.Fingerprint, &route, &ar, &as); e != nil {
			break
		}
		x.ID=strconv.FormatUint(packetID,10)
		x.ReceivedAt = at.UTC().Format(time.RFC3339Nano)
		if route.Valid && route.Int64 >= 0 && route.Int64 <= 255 {
			value := uint8(route.Int64)
			x.RouteType = &value
		}
		x.RSSI = sqlFloatOrNil(ar)
		x.SNR = sqlFloatOrNil(as)
		out.RecentPackets = append(out.RecentPackets, x)
	}
	scanErr = rows.Err()
	rows.Close()
	if e != nil || scanErr != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	if len(out.RecentPackets) > 50 {
		out.RecentPacketsTruncated = true
		out.RecentPackets = out.RecentPackets[:50]
	}

	rows, e = s.adminDB().QueryContext(ctx, `SELECT DATE_FORMAT(received_at,'%Y-%m-%dT%H:00:00Z'),COUNT(*),COUNT(DISTINCT observer_id),AVG(rssi),AVG(snr) FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND LOWER(HEX(advert_node_hash)) LIKE CONCAT(?,'%') GROUP BY 1 ORDER BY 1 LIMIT 721`, since, id)
	if e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	for rows.Next() {
		var x nodeTimelinePoint
		var ar, as sql.NullFloat64
		if e = rows.Scan(&x.Hour, &x.Count, &x.Observers, &ar, &as); e != nil {
			break
		}
		x.AverageRSSI = sqlFloatOrNil(ar)
		x.AverageSNR = sqlFloatOrNil(as)
		out.Timeline = append(out.Timeline, x)
	}
	scanErr = rows.Err()
	rows.Close()
	if e != nil || scanErr != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	// Compute availability and heatmap only after loading real hourly
	// observations. The former early call always saw an empty timeline.
	buildNodeAdvertAnalytics(&out, hours, since, time.Now().UTC())
	if prefix=="" {
		out.Evidence += " Kein verifizierter öffentlicher Routingpräfix vorhanden: Pfad- und Hop-Zuordnungen bleiben leer."
		writeJSON(w,out)
		return
	}
	type pathAggregate struct {
		count, hop int
		ambiguous bool
		last       time.Time
	}
	pathStats := map[string]pathAggregate{}
	// Match every path hash width actually covered by this signed prefix,
	// rather than only the arbitrarily selected ADVERT packet width.
	pathPredicates := []string{}
	pathArgs := []any{since}
	for width:=2;width<=len(prefix);width+=2 {
		pathPredicates=append(pathPredicates,"JSON_SEARCH(path_hashes,'one',?) IS NOT NULL")
		pathArgs=append(pathArgs,prefix[:width])
	}
	pathQuery := `SELECT path_hashes,received_at FROM observer_observations WHERE received_at>=? AND packet_type<>9 AND trace_tag IS NULL AND path_hashes IS NOT NULL AND (`+
		strings.Join(pathPredicates," OR ")+`) ORDER BY received_at DESC LIMIT 5001`
	rows, e = s.adminDB().QueryContext(ctx,pathQuery,pathArgs...)
	if e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	pathRows := 0
	for rows.Next() {
		pathRows++
		var raw []byte
		var at time.Time
		if e = rows.Scan(&raw, &at); e != nil {
			break
		}
		if pathRows > 5000 {
			out.PathsTruncated = true
			continue
		}
		var path []string
		if json.Unmarshal(raw, &path) != nil {
			continue
		}
		for hop, token := range path {
			if verifiedPathPrefixMatch(prefix, token) {
				key := strings.Join(path, ">")
				a := pathStats[key]
				a.count++
				a.hop = hop
				if prefixCandidateCounts[strings.ToLower(token)]!=1 || out.PrefixEvidenceIncomplete {a.ambiguous=true}
				if at.After(a.last) {
					a.last = at
				}
				pathStats[key] = a
				break
			}
		}
	}
	scanErr = rows.Err()
	rows.Close()
	if e != nil || scanErr != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	for key, a := range pathStats {
		out.Paths = append(out.Paths, nodePathStat{Path: strings.Split(key, ">"), Observations: a.count, LastSeen: a.last.UTC().Format(time.RFC3339Nano), Hop: a.hop, Ambiguous: a.ambiguous})
	}
	sort.Slice(out.Paths, func(i, j int) bool { return out.Paths[i].Observations > out.Paths[j].Observations })
	if len(out.Paths) > 100 {
		out.PathsTruncated = true
		out.Paths = out.Paths[:100]
	}
	hopCounts := map[int]int{}
	for _, path := range out.Paths {
		if !path.Ambiguous {hopCounts[path.Hop] += path.Observations}
	}
	for hop, count := range hopCounts {
		out.HopDistribution = append(out.HopDistribution, nodeHopBucket{Hop: hop, Observations: count})
	}
	sort.Slice(out.HopDistribution, func(i, j int) bool { return out.HopDistribution[i].Hop < out.HopDistribution[j].Hop })
	writeJSON(w, out)
}

func buildNodeAdvertAnalytics(out *observerNodeDetail, requestedHours int, since, now time.Time) {
	if out == nil {
		return
	}
	observed := make([]time.Time, 0, len(out.Timeline))
	heat := map[[2]int]int{}
	for _, point := range out.Timeline {
		at, err := time.Parse(time.RFC3339, point.Hour)
		if err != nil {
			continue
		}
		at = at.UTC()
		observed = append(observed, at)
		key := [2]int{int(at.Weekday()), at.Hour()}
		heat[key] += point.Count
	}
	for day := 0; day < 7; day++ {
		for hour := 0; hour < 24; hour++ {
			if count := heat[[2]int{day, hour}]; count > 0 {
				out.Heatmap = append(out.Heatmap, nodeHeatmapCell{DayOfWeek: day, Hour: hour, Count: count})
			}
		}
	}
	windowHours := requestedHours
	if elapsed := int(now.Sub(since).Hours()); elapsed > 0 && elapsed < windowHours {
		windowHours = elapsed
	}
	if windowHours < 1 {
		windowHours = 1
	}
	out.Analytics.ObservedHours = len(observed)
	out.Analytics.WindowHours = windowHours
	out.Analytics.AveragePerDay = float64(out.Observations) * 24 / float64(windowHours)
	if windowHours >= 24 {
		availability := float64(len(observed)) * 100 / float64(windowHours)
		if availability > 100 {
			availability = 100
		}
		out.Analytics.AdvertAvailability = &availability
	}
	if len(observed) == 0 {
		out.Analytics.LongestSilenceMS = now.Sub(since).Milliseconds()
		return
	}
	sort.Slice(observed, func(i, j int) bool { return observed[i].Before(observed[j]) })
	longest := observed[0].Sub(since)
	for i := 1; i < len(observed); i++ {
		if gap := observed[i].Sub(observed[i-1]); gap > longest {
			longest = gap
		}
	}
	if gap := now.Sub(observed[len(observed)-1]); gap > longest {
		longest = gap
	}
	if longest > 0 {
		out.Analytics.LongestSilenceMS = longest.Milliseconds()
	}
}
