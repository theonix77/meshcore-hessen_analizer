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
	out := observerComparison{Source: "admin_observer_metadata", ObserverA: a, ObserverB: b, WindowHours: hours, Since: since.Format(time.RFC3339Nano), Until: until.Format(time.RFC3339Nano), Evidence: "Schnittmenge vollständiger SHA-256-Paketfingerabdrücke im selben Auswertungsfenster; keine Aussage über Funkpfad, Weiterleitung oder Zustellung."}
	var knownA, knownB int
	if err := db.QueryRowContext(ctx, `SELECT COUNT(DISTINCT CASE WHEN observer_id=? THEN observer_id END),COUNT(DISTINCT CASE WHEN observer_id=? THEN observer_id END) FROM observer_observations WHERE received_at>=? AND received_at<=? AND observer_id IN (?,?)`, a, b, since, until, a, b).Scan(&knownA, &knownB); err != nil {
		return out, err
	}
	if knownA == 0 || knownB == 0 {
		return out, sql.ErrNoRows
	}
	if err := db.QueryRowContext(ctx, `SELECT COALESCE(SUM(heard_a=1 AND heard_b=0),0),COALESCE(SUM(heard_a=1 AND heard_b=1),0),COALESCE(SUM(heard_a=0 AND heard_b=1),0),COUNT(*) FROM (SELECT packet_fingerprint,MAX(observer_id=?) AS heard_a,MAX(observer_id=?) AS heard_b FROM observer_observations WHERE received_at>=? AND received_at<=? AND observer_id IN (?,?) GROUP BY packet_fingerprint) compared`, a, b, since, until, a, b).Scan(&out.OnlyA, &out.Both, &out.OnlyB, &out.TotalPackets); err != nil {
		return out, err
	}
	return out, nil
}
