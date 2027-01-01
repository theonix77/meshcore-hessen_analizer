package main

import (
 "bytes"
 "context"
 "crypto/sha256"
 "database/sql"
 "encoding/json"
 "errors"
 "net/http"
 "strconv"
 "strings"
 "time"
)

// This independent observer analyzer uses the official MeshCore payload hash
// only to search for SAME-CONTENT CANDIDATES whose routing paths changed.
// It intentionally keeps the exact-full-frame comparison separate. Neither
// a content match nor a time delta proves forwarding or a sender identity.
type observerPathCandidate struct {
 ID string `json:"id"`
 ObserverID string `json:"observer_id"`
 ReceivedAt string `json:"received_at"`
 OffsetMs int64 `json:"offset_ms"`
 ExactFrame bool `json:"exact_frame"`
 RouteType *uint8 `json:"route_type,omitempty"`
 PathHashes []string `json:"path_hashes"`
}
type observerPathCandidatesResult struct {
 AnchorID string `json:"anchor_id"`
 Available bool `json:"available"`
 WindowSeconds int `json:"window_seconds"`
 CandidateCount int `json:"candidate_count"`
 ChangedOnly bool `json:"changed_only"`
 Truncated bool `json:"truncated"`
 Candidates []observerPathCandidate `json:"candidates"`
 TraceTarget bool `json:"trace_target,omitempty"`
 Evidence string `json:"evidence"`
}

const observerPathCandidateLimit = 250

func (s *server) observerPathCandidates(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin" {http.Error(w,"Nicht berechtigt",http.StatusForbidden);return}
 raw:=r.URL.Query().Get("id")
 if len(raw)<1||len(raw)>20||strings.Trim(raw,"0123456789")!="" {
  http.Error(w,"Ungültige Beobachtungsnummer",http.StatusBadRequest);return
 }
 id,err:=strconv.ParseUint(raw,10,64)
 if err!=nil||id==0{http.Error(w,"Ungültige Beobachtungsnummer",http.StatusBadRequest);return}
 rawChanged:=r.URL.Query().Get("changed_only")
 if rawChanged!="" && rawChanged!="0" && rawChanged!="1"{
  http.Error(w,"Ungültiger Pfadvariantenfilter",http.StatusBadRequest);return
 }
 changedOnly:=rawChanged=="1"
 ctx,cancel:=context.WithTimeout(r.Context(),6*time.Second)
 defer cancel()
 result,err:=loadObserverPathCandidatesFiltered(ctx,s.adminDB(),id,changedOnly)
 if errors.Is(err,sql.ErrNoRows){http.Error(w,"Beobachtung nicht gefunden",http.StatusNotFound);return}
 if err!=nil{http.Error(w,"Pfadkandidaten nicht verfügbar",http.StatusServiceUnavailable);return}
 writeJSON(w,result)
}

func loadObserverPathCandidates(ctx context.Context,db *sql.DB,id uint64)(observerPathCandidatesResult,error){
 return loadObserverPathCandidatesFiltered(ctx,db,id,false)
}

func loadObserverPathCandidatesFiltered(ctx context.Context,db *sql.DB,id uint64,changedOnly bool)(observerPathCandidatesResult,error){
 out:=observerPathCandidatesResult{
  AnchorID:strconv.FormatUint(id,10),WindowSeconds:observerReceiptWindow,ChangedOnly:changedOnly,Candidates:[]observerPathCandidate{},
  Evidence:"Nur eine Übereinstimmung der öffentlichen Pakettyp-/Payload-Identität innerhalb von ±30 Sekunden. Ein abweichender Routingpfad kann auf eine erneute Weiterleitung hindeuten, belegt aber weder die Verbindung zwischen zwei Stationen noch Senderidentität oder Zustellung.",
 }
 var content,frame []byte
 var at time.Time
 var version,packetType sql.NullInt64
 if err:=db.QueryRowContext(ctx,`SELECT packet_content_hash,packet_fingerprint,received_at,packet_version,packet_type FROM observer_observations WHERE id=?`,id).Scan(
  &content,&frame,&at,&version,&packetType,
 );err!=nil{return out,err}
 if len(content)!=sha256.Size||len(frame)!=sha256.Size||!version.Valid||!packetType.Valid{
  out.Evidence="Für diesen älteren oder nicht unterstützten Paketdatensatz liegt keine geprüfte pfadunabhängige Kennung vor. Keine nachträgliche Rohdatenrekonstruktion.";
  return out,nil
 }
 out.TraceTarget=packetType.Int64==9
 if out.TraceTarget {out.Evidence="TRACE-Zielpfade sind angeforderte Positionen. Abweichende Funkframes können verschiedene SNR-Fortschrittswerte enthalten; sie beweisen keine Funkstrecke oder Zustellung."}
 out.Available=true
 // Apply server-side filtering BEFORE both COUNT and LIMIT.
 // All dynamic SQL is fixed server-owned text; user input never becomes SQL.
 clause:=" AND id<>?"
 arguments:=[]any{content,version.Int64,packetType.Int64,
  at.Add(-observerReceiptWindow*time.Second),at.Add(observerReceiptWindow*time.Second),id}
 if changedOnly {
  clause+=" AND packet_fingerprint<>?"
  arguments=append(arguments,frame)
 }
 if err:=db.QueryRowContext(ctx,`SELECT COUNT(*) FROM observer_observations
 WHERE packet_content_hash=? AND packet_version=? AND packet_type=?
 AND received_at BETWEEN ? AND ?`+clause,arguments...).Scan(&out.CandidateCount);err!=nil{return out,err}
 listArgs:=append(append([]any{},arguments...),observerPathCandidateLimit)
 rows,err:=db.QueryContext(ctx,`SELECT id,observer_id,received_at,packet_fingerprint,route_type,path_hashes FROM observer_observations
 WHERE packet_content_hash=? AND packet_version=? AND packet_type=?
 AND received_at BETWEEN ? AND ?`+clause+` ORDER BY received_at,id LIMIT ?`,listArgs...)
 if err!=nil{return out,err}
 defer rows.Close()
 for rows.Next(){
  var item observerPathCandidate
  var itemID uint64
  var received time.Time
  var rawFrame,rawPath []byte
  var route sql.NullInt64
  if err:=rows.Scan(&itemID,&item.ObserverID,&received,&rawFrame,&route,&rawPath);err!=nil{return out,err}
  item.ID=strconv.FormatUint(itemID,10)
  item.ReceivedAt=received.UTC().Format(time.RFC3339Nano)
  item.OffsetMs=received.Sub(at).Milliseconds()
  item.ExactFrame=bytes.Equal(rawFrame,frame)
  item.PathHashes=[]string{}
  if len(rawPath)>0 {
   if err:=json.Unmarshal(rawPath,&item.PathHashes);err!=nil{return out,errors.New("ungültige persistierte Pfadangabe")}
  }
  if route.Valid&&route.Int64>=0&&route.Int64<=255{value:=uint8(route.Int64);item.RouteType=&value}
  out.Candidates=append(out.Candidates,item)
 }
 if err:=rows.Err();err!=nil{return out,err}
 out.Truncated=out.CandidateCount>len(out.Candidates)
 return out,nil
}
