package main

import (
	"context"
	"database/sql"
	"net/http"
	"strconv"
	"strings"
	"time"
)

type observerComparison struct {
	Source       string `json:"source"`
	ObserverA    string `json:"observer_a"`
	ObserverB    string `json:"observer_b"`
	Mode         string `json:"mode"`
	WindowHours  int    `json:"window_hours"`
	Since        string `json:"since"`
	Until        string `json:"until"`
	TotalPackets int64  `json:"total_packets"`
	OnlyA        int64  `json:"only_a"`
	Both         int64  `json:"both"`
	SharedLatestObservationID string `json:"shared_latest_observation_id,omitempty"`
	OnlyB        int64  `json:"only_b"`
	Evidence     string `json:"evidence"`
}

func (s *server) observerCompare(w http.ResponseWriter, r *http.Request, sess adminSession) {
	if sess.role != "admin" {
		http.Error(w, "Nicht berechtigt", http.StatusForbidden)
		return
	}
	a, b := strings.TrimSpace(r.URL.Query().Get("a")), strings.TrimSpace(r.URL.Query().Get("b"))
	if !observerDetailIDPattern.MatchString(a) || !observerDetailIDPattern.MatchString(b) || strings.EqualFold(a, b) {
		http.Error(w, "Zwei unterschiedliche gültige Observer sind erforderlich", http.StatusBadRequest)
		return
	}
	mode := r.URL.Query().Get("mode")
	if mode == "" { mode = "frame" }
	if mode != "frame" && mode != "content" {
		http.Error(w, "Ungültiger Paketvergleichsmodus", http.StatusBadRequest)
		return
	}
	hours, err := observerSummaryHours(r.URL.Query().Get("hours"))
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
	defer cancel()
	result, err := loadObserverComparisonMode(ctx, s.adminDB(), a, b, hours, mode)
	if err == sql.ErrNoRows {
		http.Error(w, "Mindestens einer der Observer wurde im Zeitraum nicht gefunden", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "Observer-Vergleich nicht verfügbar", http.StatusServiceUnavailable)
		return
	}
	writeJSON(w, result)
}

func loadObserverComparison(ctx context.Context, db *sql.DB, a, b string, hours int) (observerComparison, error) {
	return loadObserverComparisonMode(ctx, db, a, b, hours, "frame")
}

func loadObserverComparisonMode(ctx context.Context, db *sql.DB, a, b string, hours int, mode string) (observerComparison, error) {
	if mode != "frame" && mode != "content" {
		return observerComparison{}, sql.ErrNoRows
	}
	column := "packet_fingerprint"
	if mode == "content" {
		column = "packet_content_hash"
	}

	until := time.Now().UTC()
	since := until.Add(-time.Duration(hours) * time.Hour)
	out := observerComparison{Source: "admin_observer_metadata", ObserverA: a, ObserverB: b, Mode:mode, WindowHours: hours, Since: since.Format(time.RFC3339Nano), Until: until.Format(time.RFC3339Nano), Evidence: "Exakter SHA-256-Funkframe-Vergleich in getrennten zeitlich zusammenhängenden Empfangsgruppen (Abstand benachbarter Belege höchstens 30 Sekunden). Gleiche Hashes aus getrennten Empfangsfenstern werden nicht kollabiert. Diese Gruppen beweisen weder Sender noch Funkstrecke oder Zustellung."}
	if mode=="content" {
		out.Evidence="Pfadunabhängige Paketinhalt-Kandidaten aus unterstützten v1-Paketen, in getrennten zeitlich zusammenhängenden Empfangsgruppen (maximal 30 Sekunden zwischen benachbarten Belegen). Ein Inhaltsmatch trotz anderem Frame ist kein Beweis für eine Weiterleitung; historische Pakete ohne Inhaltskennung zählen nicht."
	}
	var knownA, knownB int
	if err := db.QueryRowContext(ctx, `SELECT COUNT(DISTINCT CASE WHEN observer_id=? THEN observer_id END),COUNT(DISTINCT CASE WHEN observer_id=? THEN observer_id END) FROM observer_observations WHERE received_at>=? AND received_at<=? AND observer_id IN (?,?)`, a, b, since, until, a, b).Scan(&knownA, &knownB); err != nil {
		return out, err
	}
	if knownA == 0 || knownB == 0 {
		return out, sql.ErrNoRows
	}
	// The identifier is chosen only by the server from two allowlisted
	// schema columns. The same SHA-256 value can reappear in separate
	// receptions hours apart. DISTINCT(hash) would silently merge these
	// different observed episodes into a single packet group.
	//
	// Form temporal episodes independently for every hash: each new row
	// starts another episode when the preceding stored reception is more
	// than 30 seconds old. Only reception evidence is counted; neither a
	// relay nor a unique over-the-air transmission is inferred.
	const episodeQuery = `WITH observed AS (
	 SELECT observer_id,MATCH_COLUMN AS digest,received_at,id,
	 LAG(received_at) OVER (PARTITION BY MATCH_COLUMN ORDER BY received_at,id) AS previous_received
	 FROM observer_observations
	 WHERE observer_id IN (?,?) AND received_at BETWEEN ? AND ? AND MATCH_COLUMN IS NOT NULL
	), episodes AS (
	 SELECT observer_id,digest,id,received_at,
	 SUM(CASE WHEN previous_received IS NULL OR
	  TIMESTAMPDIFF(MICROSECOND,previous_received,received_at)>30000000
	  THEN 1 ELSE 0 END)
	 OVER (PARTITION BY digest ORDER BY received_at,id ROWS UNBOUNDED PRECEDING) AS episode_id
	 FROM observed
	), grouped AS (
	 SELECT digest,episode_id,
	 MAX(CASE WHEN observer_id=? THEN 1 ELSE 0 END) AS has_a,
	 MAX(CASE WHEN observer_id=? THEN 1 ELSE 0 END) AS has_b,
	 MAX(CASE WHEN observer_id=? THEN id ELSE 0 END) AS anchor_a
	 FROM episodes GROUP BY digest,episode_id
	)
	SELECT COALESCE(SUM(CASE WHEN has_a=1 AND has_b=0 THEN 1 ELSE 0 END),0),
	 COALESCE(SUM(CASE WHEN has_a=1 AND has_b=1 THEN 1 ELSE 0 END),0),
	 COALESCE(SUM(CASE WHEN has_a=0 AND has_b=1 THEN 1 ELSE 0 END),0),
	 COALESCE(MAX(CASE WHEN has_a=1 AND has_b=1 THEN anchor_a ELSE 0 END),0)
	FROM grouped`
	query:=strings.ReplaceAll(episodeQuery,"MATCH_COLUMN",column)
	var sharedReceiptID uint64
	if err:=db.QueryRowContext(ctx,query,a,b,since,until,a,b,a).Scan(
		&out.OnlyA,&out.Both,&out.OnlyB,&sharedReceiptID);err!=nil {
		return out,err
	}
	out.TotalPackets=out.OnlyA+out.Both+out.OnlyB
	if sharedReceiptID>0{out.SharedLatestObservationID=strconv.FormatUint(sharedReceiptID,10)}

	return out, nil
}
