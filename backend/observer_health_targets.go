package main

import (
	"context"
	"database/sql"
	"net/http"
	"strings"
	"time"
)

// Recent observation activity is a candidate list, never proof that an
// observer is online or that a test packet can reach its location.
type observerHealthTarget struct {
	ObserverID    string `json:"observer_id"`
	Observations  int64  `json:"observations"`
	LastSeen      string `json:"last_seen"`
	BrokerSources int64  `json:"broker_sources"`
}

type observerHealthTargetsResult struct {
	Source        string                 `json:"source"`
	WindowHours   int                    `json:"window_hours"`
	Region        string                 `json:"region"`
	Targets       []observerHealthTarget `json:"targets"`
	Interpretation string                `json:"interpretation"`
}

func (s *server) observerHealthTargets(w http.ResponseWriter, r *http.Request, sess adminSession) {
	if sess.role != "admin" {
		http.Error(w, "Nicht berechtigt", http.StatusForbidden)
		return
	}
	hours, err := observerSummaryHours(r.URL.Query().Get("hours"))
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	region := strings.TrimSpace(r.URL.Query().Get("region"))
	if !observerDetailRegionPattern.MatchString(region) {
		http.Error(w, "Ungültiger Regionsfilter", http.StatusBadRequest)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	result, err := loadObserverHealthTargets(ctx, s.adminDB(), hours, region)
	if err != nil {
		http.Error(w, "Observer-Zielauswahl nicht verfügbar", http.StatusServiceUnavailable)
		return
	}
	writeJSON(w, result)
}

func loadObserverHealthTargets(ctx context.Context, db *sql.DB, hours int, region string) (observerHealthTargetsResult, error) {
	result := observerHealthTargetsResult{
		Source: "admin_observer_metadata", WindowHours: hours, Region: region,
		Targets: []observerHealthTarget{},
		Interpretation: "Auswahl nur anhand gespeicherter Empfangsaktivität; kein Online-, Funkreichweiten- oder Zustellnachweis.",
	}
	// Whitelisted interval values and bound region; never interpolate input into SQL.
	if hours != 1 && hours != 6 && hours != 24 && hours != 168 {
		return result, sql.ErrNoRows
	}
	if !observerDetailRegionPattern.MatchString(region) {
		return result, sql.ErrNoRows
	}
	query := `SELECT observer_id,COUNT(*),MAX(received_at),
		COUNT(DISTINCT NULLIF(source_id,''))
		FROM observer_observations
		WHERE received_at>=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL ? HOUR)`
	args := []any{hours}
	if region != "" {
		query += " AND region_code=?"
		args = append(args, region)
	}
	query += ` GROUP BY observer_id
		ORDER BY COUNT(*) DESC, MAX(received_at) DESC,observer_id ASC LIMIT 50`
	rows, err := db.QueryContext(ctx, query, args...)
	if err != nil {
		return result, err
	}
	defer rows.Close()
	for rows.Next() {
		var item observerHealthTarget
		var last time.Time
		if err := rows.Scan(&item.ObserverID, &item.Observations, &last, &item.BrokerSources); err != nil {
			return result, err
		}
		item.LastSeen = last.UTC().Format(time.RFC3339Nano)
		result.Targets = append(result.Targets, item)
	}
	if err := rows.Err(); err != nil {
		return result, err
	}
	return result, nil
}
