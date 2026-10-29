package main

import (
	"context"
	"database/sql"
	"net/http"
	"strings"
	"time"
)

type observerComparison struct {
	Source       string `json:"source"`
	ObserverA    string `json:"observer_a"`
	ObserverB    string `json:"observer_b"`
	WindowHours  int    `json:"window_hours"`
	Since        string `json:"since"`
	Until        string `json:"until"`
	TotalPackets int64  `json:"total_packets"`
	OnlyA        int64  `json:"only_a"`
	Both         int64  `json:"both"`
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
	hours, err := observerSummaryHours(r.URL.Query().Get("hours"))
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
	defer cancel()
	result, err := loadObserverComparison(ctx, s.adminDB(), a, b, hours)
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
	until := time.Now().UTC()
	since := until.Add(-time.Duration(hours) * time.Hour)
	out := observerComparison{Source: "admin_observer_metadata", ObserverA: a, ObserverB: b, WindowHours: hours, Since: since.Format(time.RFC3339Nano), Until: until.Format(time.RFC3339Nano), Evidence: "Vergleich vollständiger SHA-256-Paketfingerabdrücke nur bei Empfangszeiten mit höchstens 30 Sekunden Abstand. Gleiche Fingerprints ohne zeitnahen Treffer werden getrennten Observergruppen zugerechnet; keine eindeutige Aussage über Sendung, Funkpfad oder Zustellung."}
	var knownA, knownB int
	if err := db.QueryRowContext(ctx, `SELECT COUNT(DISTINCT CASE WHEN observer_id=? THEN observer_id END),COUNT(DISTINCT CASE WHEN observer_id=? THEN observer_id END) FROM observer_observations WHERE received_at>=? AND received_at<=? AND observer_id IN (?,?)`, a, b, since, until, a, b).Scan(&knownA, &knownB); err != nil {
		return out, err
	}
	if knownA == 0 || knownB == 0 {
		return out, sql.ErrNoRows
	}
	// A single reused fingerprint days apart must NOT imply the same packet
	// crossed two observers. Use full SHA-256 and at most 30s DB reception gap.
	// An unmatched hash seen by both at distant times remains in both
	// receiver-only groups. Totals count evidence groups, not unique transmissions.
	const evidenceQuery = `WITH
	  a_hashes AS (
	    SELECT DISTINCT packet_fingerprint FROM observer_observations
	    WHERE observer_id=? AND received_at BETWEEN ? AND ?
	  ),
	  b_hashes AS (
	    SELECT DISTINCT packet_fingerprint FROM observer_observations
	    WHERE observer_id=? AND received_at BETWEEN ? AND ?
	  ),
	  paired_hashes AS (
	    SELECT DISTINCT aa.packet_fingerprint
	    FROM observer_observations aa
	    JOIN observer_observations bb
	      ON bb.packet_fingerprint=aa.packet_fingerprint
	      AND bb.observer_id=?
	      AND bb.received_at BETWEEN DATE_SUB(aa.received_at, INTERVAL 30 SECOND)
	                             AND DATE_ADD(aa.received_at, INTERVAL 30 SECOND)
	    WHERE aa.observer_id=? AND aa.received_at BETWEEN ? AND ?
	      AND bb.received_at BETWEEN ? AND ?
	  )
	SELECT
	  (SELECT COUNT(*) FROM a_hashes a LEFT JOIN paired_hashes p
	    ON p.packet_fingerprint=a.packet_fingerprint WHERE p.packet_fingerprint IS NULL),
	  (SELECT COUNT(*) FROM paired_hashes),
	  (SELECT COUNT(*) FROM b_hashes b LEFT JOIN paired_hashes p
	    ON p.packet_fingerprint=b.packet_fingerprint WHERE p.packet_fingerprint IS NULL)`
	if err := db.QueryRowContext(ctx, evidenceQuery,
		a, since, until, b, since, until, b, a, since, until, since, until,
	).Scan(&out.OnlyA, &out.Both, &out.OnlyB); err != nil {
		return out, err
	}
	out.TotalPackets = out.OnlyA + out.Both + out.OnlyB
	return out, nil
}
