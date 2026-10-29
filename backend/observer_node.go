package main

import (
	"context"
	"database/sql"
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
type nodeTimelinePoint struct {
	Hour        string   `json:"hour"`
	Count       int      `json:"count"`
	Observers   int      `json:"observers"`
	AverageRSSI *float64 `json:"average_rssi,omitempty"`
	AverageSNR  *float64 `json:"average_snr,omitempty"`
}
type nodePathStat struct {
	Path         []string `json:"path"`
	Observations int      `json:"observations"`
	LastSeen     string   `json:"last_seen"`
	Hop          int      `json:"hop"`
	Ambiguous    bool     `json:"ambiguous"`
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
	Perspectives     []nodeObserverPerspective `json:"observer_perspectives"`
	Timeline         []nodeTimelinePoint       `json:"timeline"`
	Evidence         string                    `json:"evidence"`
	Name             string                    `json:"name,omitempty"`
	Latitude         *float64                  `json:"latitude,omitempty"`
	Longitude        *float64                  `json:"longitude,omitempty"`
	Paths            []nodePathStat            `json:"paths"`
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
	out := observerNodeDetail{Source: "authorized_observer_public_metadata", ID: id, Perspectives: []nodeObserverPerspective{}, Timeline: []nodeTimelinePoint{}, Paths: []nodePathStat{}, Evidence: "Öffentlich ausgesendete ADVERT-Metadaten und tatsächliche Observer-Empfänge; kein Online-, Standort-, Zustell- oder Weiterleitungsbeleg."}
	var first, last time.Time
	var prefix string
	e = s.adminDB().QueryRowContext(ctx, `SELECT LOWER(HEX(advert_prefix)),advert_role,MIN(received_at),MAX(received_at),COUNT(*),COUNT(DISTINCT observer_id) FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND LOWER(HEX(advert_node_hash)) LIKE CONCAT(?,'%') GROUP BY advert_node_hash,advert_prefix,advert_role LIMIT 1`, since, id).Scan(&prefix, &out.Role, &first, &last, &out.Observations, &out.Observers)
	if e == sql.ErrNoRows {
		http.Error(w, "Knoten im gewählten Zeitraum nicht gefunden", 404)
		return
	}
	if e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	out.Prefix = prefix
	out.FirstSeen = first.UTC().Format(time.RFC3339Nano)
	out.LastSeen = last.UTC().Format(time.RFC3339Nano)
	var name sql.NullString
	var lat, lon sql.NullFloat64
	if e = s.adminDB().QueryRowContext(ctx, `SELECT advert_name,advert_lat,advert_lon FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND LOWER(HEX(advert_node_hash))=? ORDER BY received_at DESC LIMIT 1`, since, id).Scan(&name, &lat, &lon); e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	out.Name, out.Latitude, out.Longitude = name.String, sqlFloatOrNil(lat), sqlFloatOrNil(lon)
	if e = s.adminDB().QueryRowContext(ctx, `SELECT COUNT(DISTINCT advert_node_hash) FROM observer_observations WHERE received_at>=? AND advert_verified=TRUE AND advert_prefix=UNHEX(?)`, since, prefix).Scan(&out.PrefixIdentities); e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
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
	type pathAggregate struct {
		count, hop int
		last       time.Time
	}
	pathStats := map[string]pathAggregate{}
	rows, e = s.adminDB().QueryContext(ctx, `SELECT path_hashes,received_at FROM observer_observations WHERE received_at>=? AND path_hashes IS NOT NULL AND JSON_SEARCH(path_hashes,'one',?) IS NOT NULL ORDER BY received_at DESC LIMIT 5000`, since, prefix)
	if e != nil {
		http.Error(w, "Knotendetail nicht verfügbar", 503)
		return
	}
	for rows.Next() {
		var raw []byte
		var at time.Time
		if e = rows.Scan(&raw, &at); e != nil {
			break
		}
		var path []string
		if json.Unmarshal(raw, &path) != nil {
			continue
		}
		for hop, token := range path {
			if strings.EqualFold(token, prefix) {
				key := strings.Join(path, ">")
				a := pathStats[key]
				a.count++
				a.hop = hop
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
		out.Paths = append(out.Paths, nodePathStat{Path: strings.Split(key, ">"), Observations: a.count, LastSeen: a.last.UTC().Format(time.RFC3339Nano), Hop: a.hop, Ambiguous: out.PrefixIdentities > 1})
	}
	sort.Slice(out.Paths, func(i, j int) bool { return out.Paths[i].Observations > out.Paths[j].Observations })
	if len(out.Paths) > 100 {
		out.Paths = out.Paths[:100]
	}
	writeJSON(w, out)
}
