package main

import (
	"bytes"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

type healthCheckInput struct {
	Label             string   `json:"label"`
	PacketFingerprint string   `json:"packet_fingerprint"`
	PacketAnchorID uint64 `json:"packet_anchor_id"`
	PacketAnchorIDText string `json:"packet_anchor_id_text,omitempty"`
	MatchMode string `json:"match_mode"`
	TraceTag          *uint32  `json:"trace_tag"`
	StartsAt          string   `json:"starts_at"`
	EndsAt            string   `json:"ends_at"`
	ExpectedObservers []string `json:"expected_observers"`
}
type healthObserverResult struct {
	ObserverID  string   `json:"observer_id"`
	Status      string   `json:"status"`
	Receipts    int      `json:"receipts"`
	FirstSeen   string   `json:"first_seen,omitempty"`
	LastSeen    string   `json:"last_seen,omitempty"`
	AverageRSSI *float64 `json:"average_rssi,omitempty"`
	AverageSNR  *float64 `json:"average_snr,omitempty"`
}
type healthCheckResult struct {
	ID                string                 `json:"id"`
	Label             string                 `json:"label"`
	StartsAt          string                 `json:"starts_at"`
	EndsAt            string                 `json:"ends_at"`
	Status            string                 `json:"status"`
	ExpectedObservers []string               `json:"expected_observers"`
	Observers         []healthObserverResult `json:"observers"`
	CreatedAt         string                 `json:"created_at"`
	TraceTag          *uint32                `json:"trace_tag,omitempty"`
	MatchMode string `json:"match_mode"`
	Paths             []healthPathEvidence   `json:"paths"`
	RoutingEvidence   string                 `json:"routing_evidence"`
}
type healthPathEvidence struct {
	Path      []string `json:"path"`
	Receipts  int      `json:"receipts"`
	Observers int      `json:"observers"`
}

// Stored checks must not silently lose their target group if database data is
// malformed (or a JSON scalar). Otherwise an unrelated observer could make an
// incomplete check appear successful.
func decodeStoredExpectedObservers(raw []byte) ([]string, error) {
 var values []string
 if err:=json.Unmarshal(raw,&values);err!=nil||values==nil{
  return nil,errors.New("ungültige gespeicherte Observer-Zielgruppe")
 }
 normalized,err:=normalizeExpectedObservers(values)
 if err!=nil||len(normalized)!=len(values){
  return nil,errors.New("ungültige gespeicherte Observer-Zielgruppe")
 }
 return normalized,nil
}

func normalizeExpectedObservers(values []string) ([]string, error) {
	seen := map[string]bool{}
	result := make([]string, 0, len(values))
	if len(values) > 50 {
		return nil, errors.New("höchstens 50 Ziel-Observer erlaubt")
	}
	for _, value := range values {
		value = strings.TrimSpace(value)
		if value == "" || len(value) > 128 || strings.ContainsAny(value, "\x00\r\n\t") {
			return nil, errors.New("ungültige Observer-Kennung")
		}
		if !seen[value] {
			seen[value] = true
			result = append(result, value)
		}
	}
	sort.Strings(result)
	return result, nil
}
// A packet heard only by non-target observers must never count as successful
// coverage of the explicitly selected target group.
func healthTargetStatus(expected []string, found map[string]bool, end, now time.Time) string {
	if len(expected) == 0 {
		for _, seen := range found {
			if seen {
				return "beobachtet"
			}
		}
	} else {
		for _, id := range expected {
			if found[id] {
				return "beobachtet"
			}
		}
	}
	if now.Before(end) {
		return "nicht bestimmbar"
	}
	return "nicht beobachtet"
}

// healthObservationWhere constrains ALL supplied packet identities. A TRACE
// tag is only 32 bits and can be reused: never silently discard a supplied
// full SHA-256 fingerprint when evaluating receipts or public path evidence.
// All predicates are static SQL with bound parameters.
func healthObservationWhere(fp []byte, traceTag sql.NullInt64, start, end time.Time) (string, []any, error) {
	if (len(fp) != 0 && len(fp) != 32) || (len(fp) == 0 && !traceTag.Valid) ||
		(traceTag.Valid && (traceTag.Int64 <= 0 || traceTag.Int64 > 0xffffffff)) {
		return "", nil, errors.New("ungültige Health-Check-Paketkennung")
	}
	parts := []string{}
	args := []any{}
	if len(fp) == 32 {
		parts = append(parts, "packet_fingerprint=?")
		args = append(args, fp)
	}
	if traceTag.Valid {
		parts = append(parts, "trace_tag=?")
		args = append(args, traceTag.Int64)
	}
	parts = append(parts, "received_at BETWEEN ? AND ?")
	args = append(args, start, end)
	return strings.Join(parts, " AND "), args, nil
}

// The existing exact-frame/TRACE selector remains the default for historical
// checks. Content matching is ONLY permitted after the server authenticated
// an explicitly selected, stored observation on POST; no arbitrary content
// hash can be submitted by a browser.
func healthObservationModeWhere(fp, content []byte, mode string, traceTag sql.NullInt64, start,end time.Time)(string,[]any,error){
 if mode==""||mode=="frame" {return healthObservationWhere(fp,traceTag,start,end)}
 if mode!="content"||len(fp)!=32||len(content)!=32||traceTag.Valid {
  return "",nil,errors.New("ungültiger Modus oder Inhaltsbezug")
 }
 return "packet_content_hash=? AND received_at BETWEEN ? AND ?",[]any{content,start,end},nil
}

func parseHealthWindow(input healthCheckInput) (time.Time, time.Time, []byte, error) {
	start, e := time.Parse(time.RFC3339, input.StartsAt)
	if e != nil {
		return time.Time{}, time.Time{}, nil, errors.New("ungültiger Testbeginn")
	}
	end, e := time.Parse(time.RFC3339, input.EndsAt)
	if e != nil {
		return time.Time{}, time.Time{}, nil, errors.New("ungültiges Testende")
	}
	start = start.UTC()
	end = end.UTC()
	if !end.After(start) || end.Sub(start) > 30*time.Minute || start.Before(time.Now().Add(-30*24*time.Hour)) || end.After(time.Now().Add(10*time.Minute)) {
		return time.Time{}, time.Time{}, nil, errors.New("Testfenster muss positiv, höchstens 30 Minuten und zeitnah sein")
	}
	var fingerprint []byte
	if strings.TrimSpace(input.PacketFingerprint) != "" {
		fingerprint, e = hex.DecodeString(strings.TrimSpace(input.PacketFingerprint))
		if e != nil || len(fingerprint) != 32 {
			return time.Time{}, time.Time{}, nil, errors.New("Paketfingerabdruck muss ein vollständiger SHA-256-Wert sein")
		}
	}
	if len(fingerprint) == 0 && input.TraceTag == nil {
		return time.Time{}, time.Time{}, nil, errors.New("Paketfingerabdruck oder lokale Trace-Testkennung erforderlich")
	}
	if input.TraceTag != nil && *input.TraceTag == 0 {
		return time.Time{}, time.Time{}, nil, errors.New("Trace-Testkennung muss größer als null sein")
	}
	return start, end, fingerprint, nil
}
// Accept exact decimal IDs from the browser without converting them through
// IEEE-754 numbers. Keep the original numeric API field for existing clients.
func resolveHealthCheckAnchor(input *healthCheckInput) error {
	if input.PacketAnchorIDText=="" {return nil}
	text:=input.PacketAnchorIDText
	if input.PacketAnchorID!=0 || len(text)>20 || text[0]=='0' || strings.Trim(text,"0123456789")!="" {
		return errors.New("ungültige Paketbelegnummer")
	}
	value,err:=strconv.ParseUint(text,10,64)
	if err!=nil || value==0 {return errors.New("ungültige Paketbelegnummer")}
	input.PacketAnchorID=value
	return nil
}

func (s *server) registerObserverHealthRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/admin/observer/health-checks", s.protected(s.createObserverHealthCheck, true))
	mux.HandleFunc("GET /api/admin/observer/health-checks", s.protected(s.listObserverHealthChecks, false))
	mux.HandleFunc("GET /api/admin/observer/health-targets", s.protected(s.observerHealthTargets, false))
 s.registerMHCRoutes(mux)
}
func (s *server) createObserverHealthCheck(w http.ResponseWriter, r *http.Request, sess adminSession) {
	var input healthCheckInput
	if readBody(r, &input) != nil {
		http.Error(w, "ungültiger Testlauf", 400)
		return
	}
	input.Label = strings.TrimSpace(input.Label)
	if input.Label == "" || len(input.Label) > 120 {
		http.Error(w, "Bezeichnung erforderlich", 400)
		return
	}
	if input.MatchMode == "" {input.MatchMode="frame"}
	if input.MatchMode != "frame" && input.MatchMode != "content" {
		http.Error(w, "Ungültiger Health-Check-Modus", http.StatusBadRequest)
		return
	}
	if err:=resolveHealthCheckAnchor(&input);err!=nil {
		http.Error(w,err.Error(),http.StatusBadRequest)
		return
	}
	start, end, fingerprint, e := parseHealthWindow(input)
	if e != nil {
		http.Error(w, e.Error(), 400)
		return
	}
	var contentIdentity []byte
	if input.MatchMode=="content" {
		if input.PacketAnchorID==0 || input.TraceTag!=nil || len(fingerprint)!=32 {
			http.Error(w,"Inhaltsabgleich erfordert einen ausdrücklich ausgewählten gespeicherten Paketempfang",400)
			return
		}
		var anchorFingerprint []byte
		var anchorAt time.Time
		err:=s.adminDB().QueryRowContext(r.Context(),
			"SELECT packet_fingerprint,packet_content_hash,received_at FROM observer_observations WHERE id=?",
			input.PacketAnchorID).Scan(&anchorFingerprint,&contentIdentity,&anchorAt)
		if errors.Is(err,sql.ErrNoRows) {
			http.Error(w,"Ausgewählter Paketeingang wurde nicht gefunden",400)
			return
		}
		if err!=nil{
			http.Error(w,"Paketeingang nicht verfügbar",503)
			return
		}
		if len(contentIdentity)!=32 || !bytes.Equal(anchorFingerprint,fingerprint) ||
			anchorAt.Before(start)||anchorAt.After(end){
			http.Error(w,"Ausgewählter Paketeingang und Testfenster stimmen nicht überein",400)
			return
		}
	} else if input.PacketAnchorID!=0 {
		// In frame mode the selected anchor is only a UI hint; the immutable
		// full SHA-256 fingerprint remains the exact matching criterion.
		input.PacketAnchorID=0
	}
	observers, e := normalizeExpectedObservers(input.ExpectedObservers)
	if e != nil {
		http.Error(w, e.Error(), 400)
		return
	}
	encoded, _ := json.Marshal(observers)
	publicID, e := randomHex(16)
	if e != nil {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	_, e = s.adminDB().ExecContext(r.Context(), "INSERT INTO observer_health_checks(public_id,label,packet_fingerprint,packet_content_hash,match_mode,trace_tag,starts_at,ends_at,expected_observers,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(6))", publicID, input.Label, fingerprint, contentIdentity, input.MatchMode, input.TraceTag, start, end, encoded, sess.id)
	if e != nil {
		http.Error(w, "Testlauf konnte nicht gespeichert werden", 503)
		return
	}
	writeJSON(w, map[string]string{"id": publicID, "status": "created"})
}
func (s *server) listObserverHealthChecks(w http.ResponseWriter, r *http.Request, _ adminSession) {
	rows, e := s.adminDB().QueryContext(r.Context(), "SELECT public_id,label,packet_fingerprint,packet_content_hash,match_mode,trace_tag,starts_at,ends_at,expected_observers,created_at FROM observer_health_checks ORDER BY id DESC LIMIT 100")
	if e != nil {
		http.Error(w, "Health-Checks nicht verfügbar", 503)
		return
	}
	defer rows.Close()
	result := make([]healthCheckResult, 0)
	for rows.Next() {
		var item healthCheckResult
		var fp, content []byte
		var traceTag sql.NullInt64
		var start, end, created time.Time
		var expected []byte
		if e = rows.Scan(&item.ID, &item.Label, &fp, &content, &item.MatchMode, &traceTag, &start, &end, &expected, &created); e != nil {
			http.Error(w, "Health-Checks nicht verfügbar", 503)
			return
		}
		var targetErr error
  item.ExpectedObservers,targetErr=decodeStoredExpectedObservers(expected)
  if targetErr!=nil {
   http.Error(w,"Gespeicherte Health-Check-Zielgruppe ungültig",http.StatusServiceUnavailable)
   return
  }
		item.StartsAt = start.UTC().Format(time.RFC3339Nano)
		item.EndsAt = end.UTC().Format(time.RFC3339Nano)
		item.CreatedAt = created.UTC().Format(time.RFC3339Nano)
		if traceTag.Valid {
			value := uint32(traceTag.Int64)
			item.TraceTag = &value
		}
		where, args, selectorErr := healthObservationModeWhere(fp, content, item.MatchMode, traceTag, start, end)
		if selectorErr != nil {
			http.Error(w, "Health-Check-Paketkennung ungültig", http.StatusServiceUnavailable)
			return
		}
		item.Paths = []healthPathEvidence{}
		pathQuery := "SELECT path_hashes,COUNT(*),COUNT(DISTINCT observer_id) FROM observer_observations WHERE " + where +
			" AND path_hashes IS NOT NULL GROUP BY path_hashes ORDER BY COUNT(*) DESC LIMIT 100"
		pathRows, pathErr := s.adminDB().QueryContext(r.Context(), pathQuery, args...)
		if pathErr != nil {
			http.Error(w, "Health-Checks nicht verfügbar", 503)
			return
		}
		for pathRows.Next() {
			var raw []byte
			var evidence healthPathEvidence
			if pathRows.Scan(&raw, &evidence.Receipts, &evidence.Observers) != nil {
				pathRows.Close()
				http.Error(w, "Health-Checks nicht verfügbar", 503)
				return
			}
			if json.Unmarshal(raw, &evidence.Path) == nil && len(evidence.Path) > 0 {
				item.Paths = append(item.Paths, evidence)
			}
		}
		pathStreamErr:=pathRows.Err()
  pathCloseErr:=pathRows.Close()
  if pathStreamErr!=nil||pathCloseErr!=nil {
   http.Error(w,"Health-Check-Pfade unvollständig",http.StatusServiceUnavailable)
   return
  }
		item.RoutingEvidence = "Kein öffentlicher Pfad im Testfenster beobachtet; daraus folgt keine bestimmte Fehlerursache."
		if item.MatchMode=="content" {item.RoutingEvidence="Inhaltsgleiche Pfadkandidaten sind nur zeitnahe Beobachtungen, kein Zustell- oder Weiterleitungsbeweis."}
		for _, path := range item.Paths {
			if len(path.Path) > 1 {
				if item.MatchMode=="content" {item.RoutingEvidence="Mehrhop-Pfadfolgen wurden zu inhaltsgleichen Paketkandidaten beobachtet. Daraus folgt kein nachgewiesener Weiterleitungspfad, Sender oder Zustellbeleg."} else {item.RoutingEvidence = "Mindestens eine öffentliche Mehrhop-Pfadfolge wurde zum Testpaket beobachtet. Sie belegt die gemeldete Folge, aber weder eine eindeutige Kausalität noch Ende-zu-Ende-Zustellung."}
				break
			}
		}
		receipts, e := s.adminDB().QueryContext(r.Context(),
			"SELECT observer_id,COUNT(*),MIN(received_at),MAX(received_at),AVG(rssi),AVG(snr) FROM observer_observations WHERE "+
				where+" GROUP BY observer_id ORDER BY observer_id", args...)
		if e != nil {
			http.Error(w, "Health-Checks nicht verfügbar", 503)
			return
		}
		found := map[string]bool{}
		for receipts.Next() {
			var x healthObserverResult
			var first, last time.Time
			var ar, as sql.NullFloat64
			if e = receipts.Scan(&x.ObserverID, &x.Receipts, &first, &last, &ar, &as); e != nil {
				receipts.Close()
				http.Error(w, "Health-Checks nicht verfügbar", 503)
				return
			}
			x.Status = "beobachtet"
			x.FirstSeen = first.UTC().Format(time.RFC3339Nano)
			x.LastSeen = last.UTC().Format(time.RFC3339Nano)
			if ar.Valid {
				x.AverageRSSI = &ar.Float64
			}
			if as.Valid {
				x.AverageSNR = &as.Float64
			}
			found[x.ObserverID] = true
			item.Observers = append(item.Observers, x)
		}
		receiptStreamErr:=receipts.Err()
  receiptCloseErr:=receipts.Close()
  if receiptStreamErr!=nil||receiptCloseErr!=nil {
   http.Error(w,"Health-Check-Empfänge unvollständig",http.StatusServiceUnavailable)
   return
  }
		for _, id := range item.ExpectedObservers {
			if !found[id] {
				status := "nicht beobachtet"
				if time.Now().UTC().Before(end) {
					status = "nicht bestimmbar"
				}
				item.Observers = append(item.Observers, healthObserverResult{ObserverID: id, Status: status})
			}
		}
		item.Status = healthTargetStatus(item.ExpectedObservers, found, end, time.Now().UTC())
		result = append(result, item)
	}
	if rows.Err() != nil {
		http.Error(w, "Health-Checks nicht verfügbar", 503)
		return
	}
	writeJSON(w, map[string]any{"health_checks": result, "interpretation": "Ein Empfang belegt nur die Beobachtung dieses Pakets am jeweiligen Observer, nicht Zustellung oder Weiterleitung."})
}
