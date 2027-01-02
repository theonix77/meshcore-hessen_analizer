package main

import (
	"context"
	"database/sql"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
)

var observerDetailIDPattern = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`)
var observerDetailRegionPattern = regexp.MustCompile(`^[A-Za-z0-9._-]{0,32}$`)

type observerDetailSource struct {
	SourceID string `json:"source_id"`
	Count    int64  `json:"count"`
	LastSeen string `json:"last_seen"`
}

type observerDetailNode struct {
	ID          string   `json:"id"`
	Name        string   `json:"name,omitempty"`
	Role        uint8    `json:"role"`
	Count       int64    `json:"count"`
	LastSeen    string   `json:"last_seen"`
	AverageRSSI *float64 `json:"average_rssi,omitempty"`
	AverageSNR  *float64 `json:"average_snr,omitempty"`
}

type observerPacketEvidence struct {
	ID          string   `json:"id"`
	ReceivedAt  string   `json:"received_at"`
	Fingerprint string   `json:"packet_fingerprint"`
	PacketType  *uint8   `json:"packet_type,omitempty"`
	RouteType   *uint8   `json:"route_type,omitempty"`
	RSSI        *float64 `json:"rssi,omitempty"`
	SNR         *float64 `json:"snr,omitempty"`
}

type observerCoveragePoint struct {
	ID           string   `json:"id"`
	Name         string   `json:"name,omitempty"`
	Role         uint8    `json:"role"`
	Latitude     float64  `json:"latitude"`
	Longitude    float64  `json:"longitude"`
	Observations int64    `json:"observations"`
	FirstSeen    string   `json:"first_seen"`
	LastSeen     string   `json:"last_seen"`
	AverageRSSI  *float64 `json:"average_rssi,omitempty"`
	AverageSNR   *float64 `json:"average_snr,omitempty"`
}

type observerDetail struct {
	Source         string                  `json:"source"`
	ObserverID     string                  `json:"observer_id"`
	Region         string                  `json:"region"`
	WindowHours    int                     `json:"window_hours"`
	FirstSeen      string                  `json:"first_seen"`
	LastSeen       string                  `json:"last_seen"`
	Count          int64                   `json:"count"`
	UniquePackets  int64                   `json:"unique_packets"`
	AverageRSSI    *float64                `json:"average_rssi,omitempty"`
	AverageSNR     *float64                `json:"average_snr,omitempty"`
	ClockSamples   int64                   `json:"clock_samples"`
	ClockOffsetMS  *float64                `json:"average_clock_offset_ms,omitempty"`
	Hourly         []observerSummaryHour   `json:"hourly"`
	PacketProfiles []observerPacketProfile `json:"packet_profiles"`
	RecentPackets []observerPacketEvidence `json:"recent_packets"`
	RecentPacketsTruncated bool              `json:"recent_packets_truncated"`
	Sources        []observerDetailSource  `json:"broker_sources"`
	VerifiedNodes  []observerDetailNode    `json:"verified_nodes"`
	VerifiedNodesTruncated bool                `json:"verified_nodes_truncated"`
	CoveragePoints []observerCoveragePoint `json:"coverage_points"`
	CoveragePointsTruncated bool               `json:"coverage_points_truncated"`
	Evidence       string                  `json:"evidence"`
}

func (s *server) observerDetail(w http.ResponseWriter, r *http.Request, sess adminSession) {
	if sess.role != "admin" {
		http.Error(w, "Nicht berechtigt", http.StatusForbidden)
		return
	}
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	region := strings.TrimSpace(r.URL.Query().Get("region"))
	if !observerDetailIDPattern.MatchString(id) || !observerDetailRegionPattern.MatchString(region) {
		http.Error(w, "Ungültige Observer-Auswahl", http.StatusBadRequest)
		return
	}
	hours, err := observerSummaryHours(r.URL.Query().Get("hours"))
 if r.URL.Query().Get("hours")=="720"{hours=720;err=nil}
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
	defer cancel()
	result, err := loadObserverDetail(ctx, s.adminDB(), id, region, hours)
	if err == sql.ErrNoRows {
		http.Error(w, "Observer im gewählten Zeitraum nicht gefunden", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "Observer-Detail nicht verfügbar", http.StatusServiceUnavailable)
		return
	}
	writeJSON(w, result)
}

func loadObserverDetail(ctx context.Context, db *sql.DB, id, region string, hours int) (observerDetail, error) {
	out := observerDetail{Source: "admin_observer_metadata", ObserverID: id, Region: region, WindowHours: hours, Hourly: []observerSummaryHour{}, PacketProfiles: []observerPacketProfile{}, RecentPackets: []observerPacketEvidence{}, Sources: []observerDetailSource{}, VerifiedNodes: []observerDetailNode{}, CoveragePoints: []observerCoveragePoint{}, Evidence: "Tatsächlich persistierte Empfangsmetadaten dieses autorisierten Observers; kein Reichweiten-, Weiterleitungs-, Online- oder Zustellbeleg."}
	since := time.Now().UTC().Add(-time.Duration(hours) * time.Hour)
	where := "received_at>=? AND observer_id=?"
	args := []any{since, id}
	if region != "" {
		where += " AND region_code=?"
		args = append(args, region)
	}
	var first, last sql.NullTime
	var rssi, snr, clock sql.NullFloat64
	if err := db.QueryRowContext(ctx, `SELECT MIN(received_at),MAX(received_at),COUNT(*),COUNT(DISTINCT packet_fingerprint),AVG(rssi),AVG(snr),SUM(reported_at IS NOT NULL),AVG(TIMESTAMPDIFF(MICROSECOND,reported_at,received_at)/1000.0) FROM observer_observations WHERE `+where, args...).Scan(&first, &last, &out.Count, &out.UniquePackets, &rssi, &snr, &out.ClockSamples, &clock); err != nil {
		return out, err
	}
	if out.Count == 0 {
		return out, sql.ErrNoRows
	}
	if !first.Valid || !last.Valid {
		return out, sql.ErrNoRows
	}
	out.FirstSeen, out.LastSeen = first.Time.UTC().Format(time.RFC3339Nano), last.Time.UTC().Format(time.RFC3339Nano)
	out.AverageRSSI, out.AverageSNR, out.ClockOffsetMS = sqlFloatOrNil(rssi), sqlFloatOrNil(snr), sqlFloatOrNil(clock)
	rows, err := db.QueryContext(ctx, `SELECT DATE_FORMAT(received_at,'%Y-%m-%dT%H:00:00Z'),COUNT(*),AVG(rssi),AVG(snr) FROM observer_observations WHERE `+where+` GROUP BY 1 ORDER BY 1 LIMIT 721`, args...)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var x observerSummaryHour
		var ar, as sql.NullFloat64
		if err = rows.Scan(&x.Hour, &x.Count, &ar, &as); err != nil {
			break
		}
		x.AvgRSSI = sqlFloatOrNil(ar)
		x.AvgSNR = sqlFloatOrNil(as)
		out.Hourly = append(out.Hourly, x)
	}
	if scanErr := rows.Err(); err == nil {
		err = scanErr
	}
	rows.Close()
	if err != nil {
		return out, err
	}
	rows, err = db.QueryContext(ctx, `SELECT packet_type,route_type,COUNT(*),AVG(rssi),AVG(snr) FROM observer_observations WHERE `+where+` GROUP BY packet_type,route_type ORDER BY COUNT(*) DESC LIMIT 64`, args...)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var x observerPacketProfile
		var pt, rt sql.NullInt64
		var ar, as sql.NullFloat64
		if err = rows.Scan(&pt, &rt, &x.Count, &ar, &as); err != nil {
			break
		}
		x.ObserverID = id
		x.Region = region
		x.PacketType = sqlByteOrNil(pt)
		x.RouteType = sqlByteOrNil(rt)
		x.AverageRSSI = sqlFloatOrNil(ar)
		x.AverageSNR = sqlFloatOrNil(as)
		out.PacketProfiles = append(out.PacketProfiles, x)
	}
	if scanErr := rows.Err(); err == nil {
		err = scanErr
	}
	rows.Close()
	if err != nil {
		return out, err
	}
	rows, err = db.QueryContext(ctx, `SELECT id,received_at,LOWER(HEX(packet_fingerprint)),packet_type,route_type,rssi,snr
		FROM observer_observations WHERE `+where+` ORDER BY received_at DESC,id DESC LIMIT 101`, args...)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var x observerPacketEvidence
		var packetID uint64
		var at time.Time
		var packetType, routeType sql.NullInt64
		var ar, as sql.NullFloat64
		if err = rows.Scan(&packetID, &at, &x.Fingerprint, &packetType, &routeType, &ar, &as); err != nil {
			break
		}
		x.ID=strconv.FormatUint(packetID,10)
		x.ReceivedAt = at.UTC().Format(time.RFC3339Nano)
		x.PacketType = sqlByteOrNil(packetType)
		x.RouteType = sqlByteOrNil(routeType)
		x.RSSI = sqlFloatOrNil(ar)
		x.SNR = sqlFloatOrNil(as)
		out.RecentPackets = append(out.RecentPackets, x)
	}
	if scanErr := rows.Err(); err == nil {
		err = scanErr
	}
	rows.Close()
	if err != nil {
		return out, err
	}
	if len(out.RecentPackets) > 100 {
		out.RecentPacketsTruncated = true
		out.RecentPackets = out.RecentPackets[:100]
	}
	rows, err = db.QueryContext(ctx, `SELECT COALESCE(source_id,''),COUNT(*),MAX(received_at) FROM observer_observations WHERE `+where+` GROUP BY source_id ORDER BY COUNT(*) DESC LIMIT 16`, args...)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var x observerDetailSource
		var at time.Time
		if err = rows.Scan(&x.SourceID, &x.Count, &at); err != nil {
			break
		}
		x.LastSeen = at.UTC().Format(time.RFC3339Nano)
		out.Sources = append(out.Sources, x)
	}
	if scanErr := rows.Err(); err == nil {
		err = scanErr
	}
	rows.Close()
	if err != nil {
		return out, err
	}
	rows, err = db.QueryContext(ctx, `SELECT LOWER(HEX(advert_node_hash)),COALESCE(MAX(advert_name),''),advert_role,COUNT(*),MAX(received_at),AVG(rssi),AVG(snr) FROM observer_observations WHERE `+where+` AND advert_verified=TRUE AND advert_node_hash IS NOT NULL GROUP BY advert_node_hash,advert_role ORDER BY COUNT(*) DESC LIMIT 101`, args...)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var x observerDetailNode
		var at time.Time
		var ar, as sql.NullFloat64
		if err = rows.Scan(&x.ID, &x.Name, &x.Role, &x.Count, &at, &ar, &as); err != nil {
			break
		}
		x.LastSeen = at.UTC().Format(time.RFC3339Nano)
		x.AverageRSSI = sqlFloatOrNil(ar)
		x.AverageSNR = sqlFloatOrNil(as)
		out.VerifiedNodes = append(out.VerifiedNodes, x)
	}
	if scanErr := rows.Err(); err == nil {
		err = scanErr
	}
	rows.Close()
	if err != nil {
		return out, err
	}
	if len(out.VerifiedNodes) > 100 {
		out.VerifiedNodesTruncated = true
		out.VerifiedNodes = out.VerifiedNodes[:100]
	}
	rows, err = db.QueryContext(ctx, `SELECT LOWER(HEX(advert_node_hash)),COALESCE(MAX(advert_name),''),advert_role,advert_lat,advert_lon,COUNT(*),MIN(received_at),MAX(received_at),AVG(rssi),AVG(snr)
		FROM observer_observations WHERE `+where+` AND advert_verified=TRUE AND advert_node_hash IS NOT NULL AND advert_lat IS NOT NULL AND advert_lon IS NOT NULL
		GROUP BY advert_node_hash,advert_role,advert_lat,advert_lon ORDER BY COUNT(*) DESC LIMIT 251`, args...)
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var x observerCoveragePoint
		var firstAt, lastAt time.Time
		var ar, as sql.NullFloat64
		if err = rows.Scan(&x.ID, &x.Name, &x.Role, &x.Latitude, &x.Longitude, &x.Observations, &firstAt, &lastAt, &ar, &as); err != nil {
			break
		}
		x.FirstSeen = firstAt.UTC().Format(time.RFC3339Nano)
		x.LastSeen = lastAt.UTC().Format(time.RFC3339Nano)
		x.AverageRSSI = sqlFloatOrNil(ar)
		x.AverageSNR = sqlFloatOrNil(as)
		out.CoveragePoints = append(out.CoveragePoints, x)
	}
	if scanErr := rows.Err(); err == nil {
		err = scanErr
	}
	rows.Close()
	if err == nil && len(out.CoveragePoints) > 250 {
		out.CoveragePointsTruncated = true
		out.CoveragePoints = out.CoveragePoints[:250]
	}
	return out, err
}
