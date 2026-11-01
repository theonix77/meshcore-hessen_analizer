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
	out := observerComparison{Source: "admin_observer_metadata", ObserverA: a, ObserverB: b, Mode:mode, WindowHours: hours, Since: since.Format(time.RFC3339Nano), Until: until.Format(time.RFC3339Nano), Evidence: "Exakter SHA-256-Funkframe-Vergleich nur bei höchstens 30 Sekunden Empfangszeitabstand. Diese Gruppen beweisen weder Sender noch Funkstrecke oder Zustellung."}
	if mode=="content" {
		out.Evidence="Pfadunabhängige Paketinhalt-Kandidaten aus unterstützten v1-Paketen innerhalb von höchstens 30 Sekunden. Ein Inhaltsmatch trotz anderem Frame ist kein Beweis, dass ein Repeater weitergeleitet hat; historische Pakete ohne Inhaltskennung zählen nicht mit."
	}
	var knownA, knownB int
	if err := db.QueryRowContext(ctx, `SELECT COUNT(DISTINCT CASE WHEN observer_id=? THEN observer_id END),COUNT(DISTINCT CASE WHEN observer_id=? THEN observer_id END) FROM observer_observations WHERE received_at>=? AND received_at<=? AND observer_id IN (?,?)`, a, b, since, until, a, b).Scan(&knownA, &knownB); err != nil {
		return out, err
	}
	if knownA == 0 || knownB == 0 {
		return out, sql.ErrNoRows
	}
	// The column name is strictly server-selected, NEVER raw URL input.
	// Historical records without normalized identities are excluded from the
	// content mode. Both modes still require server-receipt times <=30 s apart.
	const queryTemplate = `WITH
	  a_hashes AS (
	    SELECT DISTINCT MATCH_COLUMN FROM observer_observations
	    WHERE observer_id=? AND received_at BETWEEN ? AND ?
	      AND MATCH_COLUMN IS NOT NULL
	  ),
	  b_hashes AS (
	    SELECT DISTINCT MATCH_COLUMN FROM observer_observations
	    WHERE observer_id=? AND received_at BETWEEN ? AND ?
	      AND MATCH_COLUMN IS NOT NULL
	  ),
	  paired_hashes AS (
	    SELECT DISTINCT aa.MATCH_COLUMN
	    FROM observer_observations aa
	    JOIN observer_observations bb
	      ON bb.MATCH_COLUMN=aa.MATCH_COLUMN
	      AND bb.observer_id=?
	      AND bb.received_at BETWEEN DATE_SUB(aa.received_at, INTERVAL 30 SECOND)
	                             AND DATE_ADD(aa.received_at, INTERVAL 30 SECOND)
	    WHERE aa.observer_id=? AND aa.received_at BETWEEN ? AND ?
	      AND bb.received_at BETWEEN ? AND ?
	      AND aa.MATCH_COLUMN IS NOT NULL
	  )
	SELECT
	  (SELECT COUNT(*) FROM a_hashes a LEFT JOIN paired_hashes p
	    ON p.MATCH_COLUMN=a.MATCH_COLUMN WHERE p.MATCH_COLUMN IS NULL),
	  (SELECT COUNT(*) FROM paired_hashes),
	  (SELECT COUNT(*) FROM b_hashes b LEFT JOIN paired_hashes p
	    ON p.MATCH_COLUMN=b.MATCH_COLUMN WHERE p.MATCH_COLUMN IS NULL)`
	evidenceQuery := strings.ReplaceAll(queryTemplate, "MATCH_COLUMN", column)
	if err := db.QueryRowContext(ctx, evidenceQuery,
		a, since, until, b, since, until, b, a, since, until, since, until,
	).Scan(&out.OnlyA, &out.Both, &out.OnlyB); err != nil {
		return out, err
	}
	out.TotalPackets = out.OnlyA + out.Both + out.OnlyB
	if out.Both>0 {
		// A real stored receipt anchors the aggregate to the existing
		// protected packet viewer. The comparison column is selected only
		// by the server from the two allowlisted hash fields.
		anchorSQL:=strings.ReplaceAll(`SELECT aa.id FROM observer_observations aa
			JOIN observer_observations bb ON bb.MATCH_COLUMN=aa.MATCH_COLUMN
			AND bb.observer_id=? AND bb.received_at BETWEEN ? AND ?
			AND bb.received_at BETWEEN DATE_SUB(aa.received_at,INTERVAL 30 SECOND)
			AND DATE_ADD(aa.received_at,INTERVAL 30 SECOND)
			WHERE aa.observer_id=? AND aa.received_at BETWEEN ? AND ?
			AND aa.MATCH_COLUMN IS NOT NULL
			ORDER BY aa.received_at DESC,aa.id DESC LIMIT 1`,"MATCH_COLUMN",column)
		var sharedReceiptID uint64
		lookupErr:=db.QueryRowContext(ctx,anchorSQL,b,since,until,a,since,until).Scan(&sharedReceiptID)
		if lookupErr!=nil && lookupErr!=sql.ErrNoRows{return out,lookupErr}
		if lookupErr==nil {out.SharedLatestObservationID=strconv.FormatUint(sharedReceiptID,10)}
	}
	return out, nil
}
