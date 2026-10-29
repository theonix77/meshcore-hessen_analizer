package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"
	"net/http"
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
	ID         uint64   `json:"id"`
	ObserverID string   `json:"observer_id"`
	Region     string   `json:"region"`
	ReceivedAt string   `json:"received_at"`
	ReportedAt string   `json:"reported_at,omitempty"`
	OffsetMs   int64    `json:"offset_ms"`
	RSSI       *float64 `json:"rssi,omitempty"`
	SNR        *float64 `json:"snr,omitempty"`
	RawBytes   int      `json:"raw_bytes"`
}
type observerReceiptComparison struct {
	AnchorID         uint64            `json:"anchor_id"`
	Fingerprint      string            `json:"packet_fingerprint"`
	AnchorReceivedAt string            `json:"anchor_received_at"`
	TimeWindowSecs   int               `json:"time_window_seconds"`
	ObserverCount    int               `json:"observer_count"`
	ReceiptCount     int               `json:"receipt_count"`
	Truncated        bool              `json:"truncated"`
	Receipts         []observerReceipt `json:"receipts"`
	Evidence         string            `json:"evidence"`
}
const observerReceiptWindow = 30
const observerReceiptLimit = 250

func (s *server) registerObserverReceipts(mux *http.ServeMux) {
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
		AnchorID: anchorID, TimeWindowSecs: observerReceiptWindow,
		Receipts: []observerReceipt{},
		Evidence: "Gleicher vollständiger Paketfingerabdruck bei verschiedenen Observern innerhalb von ±30 Sekunden. Dies beweist weder einen bestimmten Funkpfad noch eine erfolgreiche Weiterleitung oder Zustellung.",
	}
	var fingerprint []byte
	var anchor time.Time
	err := db.QueryRowContext(ctx, `SELECT packet_fingerprint,received_at
		FROM observer_observations WHERE id=?`, anchorID).Scan(&fingerprint, &anchor)
	if err != nil { return out, err }
	if len(fingerprint) != sha256.Size {
		return out, errors.New("unerwartete Paketfingerabdruckgröße")
	}
	out.Fingerprint = hex.EncodeToString(fingerprint[:8])
	out.AnchorReceivedAt = anchor.UTC().Format(time.RFC3339Nano)
	start, end := anchor.Add(-observerReceiptWindow*time.Second), anchor.Add(observerReceiptWindow*time.Second)
	if err = db.QueryRowContext(ctx, `SELECT COUNT(*), COUNT(DISTINCT observer_id)
		FROM observer_observations
		WHERE packet_fingerprint=? AND received_at BETWEEN ? AND ?`,
		fingerprint, start, end).Scan(&out.ReceiptCount, &out.ObserverCount); err != nil {
		return out, err
	}
	rows, err := db.QueryContext(ctx, `SELECT id,observer_id,region_code,received_at,
		reported_at,rssi,snr,raw_bytes
		FROM observer_observations
		WHERE packet_fingerprint=? AND received_at BETWEEN ? AND ?
		ORDER BY received_at ASC,id ASC LIMIT ?`,
		fingerprint, start, end, observerReceiptLimit)
	if err != nil { return out, err }
	defer rows.Close()
	for rows.Next() {
		var item observerReceipt
		var received time.Time
		var reported sql.NullTime
		var rssi,snr sql.NullFloat64
		if err := rows.Scan(&item.ID,&item.ObserverID,&item.Region,
			&received,&reported,&rssi,&snr,&item.RawBytes); err != nil {
			return out, err
		}
		item.ReceivedAt = received.UTC().Format(time.RFC3339Nano)
		item.OffsetMs = received.Sub(anchor).Milliseconds()
		if reported.Valid {item.ReportedAt=reported.Time.UTC().Format(time.RFC3339Nano)}
		item.RSSI = sqlFloatOrNil(rssi)
		item.SNR = sqlFloatOrNil(snr)
		out.Receipts=append(out.Receipts,item)
	}
	if err := rows.Err(); err != nil {return out,err}
	out.Truncated = out.ReceiptCount > len(out.Receipts)
	return out,nil
}
