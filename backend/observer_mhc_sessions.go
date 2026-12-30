package main

import (
 "context"
 "database/sql"
 "encoding/hex"
 "encoding/json"
 "errors"
 "net"
 "net/http"
 "regexp"
 "sort"
 "strconv"
 "strings"
 "time"
)

var mhcPublicID=regexp.MustCompile(`^[0-9a-f]{32}$`)
func secureMHCRequest(r *http.Request) bool{
 if r.TLS!=nil{return true}
 host,_,err:=net.SplitHostPort(r.RemoteAddr)
 if err!=nil{return false}
 ip:=net.ParseIP(host)
 return ip!=nil&&ip.IsLoopback()&&r.Header.Get("X-Forwarded-Proto")=="https"
}
type mhcCreateInput struct{
 Label string `json:"label"`
 Marker string `json:"marker"`
 ChannelSecret string `json:"channel_secret"`
 ExpectedObservers []string `json:"expected_observers"`
 PublicScopeNames []string `json:"public_scope_names"`
 ConfirmAuthorized bool `json:"confirm_authorized"`
}
type mhcObserverStatus struct{
 ObserverID string `json:"observer_id"`
 Receipts int64 `json:"receipts"`
 Status string `json:"status"`
 FirstSeen string `json:"first_seen,omitempty"`
 LastSeen string `json:"last_seen,omitempty"`
 AverageRSSI *float64 `json:"average_rssi,omitempty"`
 AverageSNR *float64 `json:"average_snr,omitempty"`
}
type mhcPathEvidence struct{
 Path []string `json:"path"`
 Receipts int64 `json:"receipts"`
 Observers int64 `json:"observers"`
}
type mhcReportedScope struct{
 ObserverID string `json:"observer_id"`
 Receipts int64 `json:"receipts"`
 mhcScopeEvidence
}
type mhcReport struct{
 ID string `json:"id"`
 Label string `json:"label"`
 StartsAt string `json:"starts_at"`
 EndsAt string `json:"ends_at"`
 Status string `json:"status"`
 Receipts int64 `json:"receipts"`
 ExpectedObservers []string `json:"expected_observers"`
 Observers []mhcObserverStatus `json:"observers"`
 Paths []mhcPathEvidence `json:"paths"`
 PathsTruncated bool `json:"paths_truncated"`
 Scopes []mhcReportedScope `json:"scopes"`
 ScopesTruncated bool `json:"scopes_truncated"`
}
func (s *server) registerMHCRoutes(mux *http.ServeMux){
 mux.HandleFunc("POST /api/admin/observer/mhc-sessions",s.protected(s.startMHCTest,true))
 mux.HandleFunc("GET /api/admin/observer/mhc-sessions",s.protected(s.listMHCTests,false))
 mux.HandleFunc("POST /api/admin/observer/mhc-stop",s.protected(s.stopMHCTest,true))
}
func (s *server) startMHCTest(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",403);return}
 if !secureMHCRequest(r){http.Error(w,"Testkanalgeheimnis nur über HTTPS",403);return}
 if s.integrations==nil||s.integrations.mhc==nil{http.Error(w,"Observer-Dienst nicht verfügbar",503);return}
 // Serialize the authorization+DB commit+ephemeral key install with MQTT
 // reload/shutdown: otherwise a restart could clear sessions first, then a
 // late request could add a key after the old connection was removed.
 s.integrations.reloadMu.Lock()
 defer s.integrations.reloadMu.Unlock()
 if !s.integrations.allObserverSubscriptionsReady(){http.Error(w,"MHC-Test benötigt bestätigte MQTT-Abonnements auf allen konfigurierten Brokern",409);return}
 var observerEnabled bool
 if err:=s.adminDB().QueryRowContext(r.Context(),"SELECT observer_enabled FROM integration_settings WHERE id=1").Scan(&observerEnabled);err!=nil{
  http.Error(w,"Observer-Konfiguration nicht verfügbar",503);return
 }
 if !observerEnabled{http.Error(w,"Observer-MQTT-Empfang muss für MHC aktiv sein",409);return}
 allowed,e:=s.limit(r.Context(),"mhc-test:"+clientIP(r),6,true)
 if adminRateLimitRejected(w,e,allowed,"MHC-Testlimit erreicht"){return}
 var in mhcCreateInput
 if readBody(r,&in)!=nil||!in.ConfirmAuthorized{http.Error(w,"Ausdrückliche Freigabe des eigenen Testkanals erforderlich",400);return}
 in.Label=strings.TrimSpace(in.Label)
 if in.Label==""||len(in.Label)>120||!mhcMarkerPattern.MatchString(in.Marker)||(len(in.ChannelSecret)!=32&&len(in.ChannelSecret)!=64){
  http.Error(w,"Ungültige Testangaben",400);return
 }
 key,e:=hex.DecodeString(in.ChannelSecret)
 if e!=nil||!validMHCSecret(key){http.Error(w,"Ungültiger 16- oder 32-Byte-Testkanalschlüssel",400);return}
 defer func(){for i:=range key{key[i]=0}}()
 targets,e:=normalizeExpectedObservers(in.ExpectedObservers)
 if e!=nil||len(targets)==0{http.Error(w,"Mindestens ein gültiger Ziel-Observer erforderlich",400);return}
 if _,e=prepareMHCPublicScopes(in.PublicScopeNames);e!=nil{http.Error(w,"Ungültige öffentliche Regionsnamen (maximal 64, keine privaten Schlüssel)",400);return}
 if s.integrations.mhc.activeCount(time.Now().UTC())>=mhcMaxActive{http.Error(w,"Höchstens vier aktive Testsitzungen",429);return}
 now:=time.Now().UTC();expires:=now.Add(mhcSessionLifetime)
 publicID,e:=randomHex(16);if e!=nil{http.Error(w,"Sitzung kann nicht angelegt werden",503);return}
 values,_:=json.Marshal(targets)
 cookie,e:=r.Cookie(adminCookie)
 if e!=nil{http.Error(w,"Nicht angemeldet",401);return}
 tx,e:=s.adminDB().BeginTx(r.Context(),nil)
 if e!=nil{http.Error(w,"MHC-Datenbank nicht verfügbar",503);return}
 defer tx.Rollback()
 sessionHash:=digest(cookie.Value)
 var grantExpires time.Time
 e=tx.QueryRowContext(r.Context(),
  "SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",
  sessionHash).Scan(&grantExpires)
 if errors.Is(e,sql.ErrNoRows){
  http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return
 }
 if e!=nil{http.Error(w,"MHC-Datenbank nicht verfügbar",503);return}
 result,e:=tx.ExecContext(r.Context(),
  "INSERT INTO observer_mhc_sessions(public_id,label,expected_observers,starts_at,ends_at,created_by,created_at) VALUES(?,?,?,?,?,?,UTC_TIMESTAMP(6))",
  publicID,in.Label,values,now,expires,sess.id)
 if e!=nil{http.Error(w,"MHC-Datenbank nicht verfügbar",503);return}
 id,e:=result.LastInsertId()
 if e!=nil{http.Error(w,"MHC-Datenbank nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_stepup_grants WHERE session_hash=?",sessionHash);e!=nil{
  http.Error(w,"MHC-Datenbank nicht verfügbar",503);return
 }
 if e=auditTx(r.Context(),tx,sess.id,"mhc_optin_test_started");e!=nil{
  http.Error(w,"MHC-Test konnte nicht revisionssicher aktiviert werden",503);return
 }
 if e=tx.Commit();e!=nil{http.Error(w,"MHC-Datenbank nicht verfügbar",503);return}
 if e=s.integrations.mhc.add(uint64(id),in.Marker,key,expires,now,in.PublicScopeNames...);e!=nil{
  _,_=s.adminDB().ExecContext(r.Context(),"DELETE FROM observer_mhc_sessions WHERE id=?",id)
  http.Error(w,"Testkanal konnte nicht aktiviert werden",409);return
 }
 writeJSON(w,map[string]any{"id":publicID,"marker":in.Marker,"ends_at":expires.Format(time.RFC3339Nano),"status":"listening"})
}
func (s *server) stopMHCTest(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",403);return}
 var in struct{ID string `json:"id"`}
 if readBody(r,&in)!=nil||!mhcPublicID.MatchString(in.ID){http.Error(w,"Ungültige Testsitzung",400);return}
 tx,e:=s.adminDB().BeginTx(r.Context(),nil)
 if e!=nil{http.Error(w,"MHC-Datenbank nicht verfügbar",503);return}
 defer tx.Rollback()
 var id uint64
 e=tx.QueryRowContext(r.Context(),
  "SELECT id FROM observer_mhc_sessions WHERE public_id=? AND created_by=? FOR UPDATE",in.ID,sess.id).Scan(&id)
 if errors.Is(e,sql.ErrNoRows){http.Error(w,"Test nicht gefunden",404);return}
 if e!=nil{http.Error(w,"MHC-Datenbank nicht verfügbar",503);return}
 _,e=tx.ExecContext(r.Context(),
  "UPDATE observer_mhc_sessions SET stopped_at=IF(ends_at>UTC_TIMESTAMP(6),COALESCE(stopped_at,UTC_TIMESTAMP(6)),stopped_at), ends_at=LEAST(ends_at,UTC_TIMESTAMP(6)) WHERE id=?",id)
 if e!=nil{http.Error(w,"MHC-Datenbank nicht verfügbar",503);return}
 if e=auditTx(r.Context(),tx,sess.id,"mhc_optin_test_stopped");e!=nil{
  http.Error(w,"Test konnte nicht revisionssicher gestoppt werden",503);return
 }
 if e=tx.Commit();e!=nil{http.Error(w,"MHC-Datenbank nicht verfügbar",503);return}
 if s.integrations!=nil&&s.integrations.mhc!=nil{s.integrations.mhc.remove(id)}
 writeJSON(w,map[string]any{"stopped":true})
}
func (s *server) listMHCTests(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",403);return}
 ctx,cancel:=context.WithTimeout(r.Context(),6*time.Second);defer cancel()
 retention:=30
 if e:=s.adminDB().QueryRowContext(ctx,"SELECT observer_retention_days FROM integration_settings WHERE id=1").Scan(&retention);e!=nil && !errors.Is(e,sql.ErrNoRows){
  http.Error(w,"Observer-Aufbewahrung nicht verfügbar",503);return
 }
 if retention<1||retention>365{retention=30}
 before:=uint64(0)
 if raw:=r.URL.Query().Get("before");raw!=""{
  value,parseErr:=strconv.ParseUint(raw,10,64)
  if parseErr!=nil||value==0{http.Error(w,"Ungültiger MHC-Seitencursor",400);return}
  before=value
 }
 sqlQuery:=`SELECT id,public_id,label,expected_observers,starts_at,ends_at,stopped_at,completed_at,interrupted_at FROM observer_mhc_sessions
 WHERE created_by=? AND created_at>DATE_SUB(UTC_TIMESTAMP(6),INTERVAL ? DAY)`
 sqlArgs:=[]any{sess.id,retention}
 if before>0{
  sqlQuery+=" AND id<?"
  sqlArgs=append(sqlArgs,before)
 }
 sqlQuery+=" ORDER BY id DESC LIMIT 31"
 rows,e:=s.adminDB().QueryContext(ctx,sqlQuery,sqlArgs...)
 if e!=nil{http.Error(w,"MHC-Tests nicht verfügbar",503);return}
 type item struct{internal uint64;report mhcReport;start,end time.Time;stopped,completed,interrupted sql.NullTime}
 all:=[]item{}
 for rows.Next(){
  var value item
  var targets []byte
  if e=rows.Scan(&value.internal,&value.report.ID,&value.report.Label,&targets,&value.start,&value.end,&value.stopped,&value.completed,&value.interrupted);e!=nil{break}
  value.report.ExpectedObservers,e=decodeStoredExpectedObservers(targets)
  if e!=nil{break}
  value.report.StartsAt=value.start.UTC().Format(time.RFC3339Nano)
  value.report.EndsAt=value.end.UTC().Format(time.RFC3339Nano)
  value.report.Observers=[]mhcObserverStatus{}
  all=append(all,value)
 }
 if e==nil{e=rows.Err()}
 closeErr:=rows.Close()
 if e!=nil||closeErr!=nil{http.Error(w,"MHC-Tests unvollständig",503);return}
 historyHasMore:=len(all)>30
 if historyHasMore{all=all[:30]}
 nextCursor:=uint64(0)
 if historyHasMore&&len(all)>0{nextCursor=all[len(all)-1].internal}
 now:=time.Now().UTC()
 for i:=range all{
  value:=&all[i]
  listening:=s.integrations!=nil&&s.integrations.allObserverSubscriptionsReady()&&s.integrations.mhc!=nil&&s.integrations.mhc.isListening(value.internal,now)
  if value.stopped.Valid{value.report.Status="stopped"}else if value.interrupted.Valid{value.report.Status="interrupted"}else if value.completed.Valid{value.report.Status="finished"}else if listening&&value.end.After(now){value.report.Status="listening"}else{value.report.Status="interrupted"}
  observerData:=map[string]mhcObserverStatus{}
  for _,target:=range value.report.ExpectedObservers{
   status:="not_observed"
   if value.report.Status=="listening"{status="pending"}else if value.report.Status=="interrupted"||value.report.Status=="stopped"{status="undetermined"}
   observerData[target]=mhcObserverStatus{ObserverID:target,Status:status}
  }
  received,err:=s.adminDB().QueryContext(ctx,`SELECT o.observer_id,COUNT(*),MIN(o.received_at),MAX(o.received_at),AVG(o.rssi),AVG(o.snr)
 FROM observer_mhc_receipts r JOIN observer_observations o ON o.id=r.observation_id
 WHERE r.session_id=? GROUP BY o.observer_id ORDER BY o.observer_id`,value.internal)
  if err!=nil{http.Error(w,"MHC-Empfänge nicht verfügbar",503);return}
  for received.Next(){
   var x mhcObserverStatus
   var first,last time.Time
   var rssi,snr sql.NullFloat64
   if err=received.Scan(&x.ObserverID,&x.Receipts,&first,&last,&rssi,&snr);err!=nil{break}
   x.FirstSeen=first.UTC().Format(time.RFC3339Nano)
   x.LastSeen=last.UTC().Format(time.RFC3339Nano)
   if rssi.Valid{x.AverageRSSI=&rssi.Float64}
   if snr.Valid{x.AverageSNR=&snr.Float64}
   x.Status="observed"
   observerData[x.ObserverID]=x
   value.report.Receipts+=x.Receipts
  }
  if err==nil{err=received.Err()}
  closeErr=received.Close()
  if err!=nil||closeErr!=nil{http.Error(w,"MHC-Empfänge unvollständig",503);return}
  for _,v:=range observerData{value.report.Observers=append(value.report.Observers,v)}
  sort.Slice(value.report.Observers,func(i,j int)bool{return value.report.Observers[i].ObserverID<value.report.Observers[j].ObserverID})
  value.report.Paths=[]mhcPathEvidence{}
  pathRows,pathErr:=s.adminDB().QueryContext(ctx,`SELECT o.path_hashes,COUNT(*),COUNT(DISTINCT o.observer_id)
 FROM observer_mhc_receipts r JOIN observer_observations o ON o.id=r.observation_id
 WHERE r.session_id=? AND o.path_hashes IS NOT NULL
 GROUP BY o.path_hashes ORDER BY COUNT(*) DESC LIMIT 51`,value.internal)
  if pathErr!=nil{http.Error(w,"MHC-Pfadbelege nicht verfügbar",503);return}
  for pathRows.Next(){
   var raw []byte
   var evidence mhcPathEvidence
   if pathErr=pathRows.Scan(&raw,&evidence.Receipts,&evidence.Observers);pathErr!=nil{break}
   if json.Unmarshal(raw,&evidence.Path)!=nil{pathErr=errors.New("ungültige MHC-Pfadbelege");break}
   if len(value.report.Paths)>=50{value.report.PathsTruncated=true;continue}
   if len(evidence.Path)>0{value.report.Paths=append(value.report.Paths,evidence)}
  }
  if pathErr==nil{pathErr=pathRows.Err()}
  pathCloseErr:=pathRows.Close()
  if pathErr!=nil||pathCloseErr!=nil{http.Error(w,"MHC-Pfadbelege unvollständig",503);return}
  value.report.Scopes=[]mhcReportedScope{}
  // JSON text is grouped byte-for-byte, never with case-insensitive
  // collation: #HE and #he are different keys in MeshCore firmware.
  scopeRows,scopeErr:=s.adminDB().QueryContext(ctx,`SELECT o.observer_id,CAST(r.scope_evidence AS BINARY),COUNT(*)
 FROM observer_mhc_receipts r JOIN observer_observations o ON o.id=r.observation_id
 WHERE r.session_id=? GROUP BY o.observer_id,CAST(r.scope_evidence AS BINARY)
 ORDER BY COUNT(*) DESC,o.observer_id,CAST(r.scope_evidence AS BINARY) LIMIT 51`,value.internal)
  if scopeErr!=nil{http.Error(w,"MHC-Scope-Belege nicht verfügbar",503);return}
  for scopeRows.Next(){
   var raw []byte
   var evidence mhcReportedScope
   if scopeErr=scopeRows.Scan(&evidence.ObserverID,&raw,&evidence.Receipts);scopeErr!=nil{break}
   evidence.mhcScopeEvidence,scopeErr=decodeMHCScopeEvidence(raw)
   if scopeErr!=nil{break}
   if len(value.report.Scopes)>=50{value.report.ScopesTruncated=true;continue}
   value.report.Scopes=append(value.report.Scopes,evidence)
  }
  if scopeErr==nil{scopeErr=scopeRows.Err()}
  scopeCloseErr:=scopeRows.Close()
  if scopeErr!=nil||scopeCloseErr!=nil{http.Error(w,"MHC-Scope-Belege unvollständig",503);return}
 }
 out:=make([]mhcReport,0,len(all));for _,v:=range all{out=append(out,v.report)}
 writeJSON(w,map[string]any{"retention_days":retention,"has_more":historyHasMore,"next_cursor":strconv.FormatUint(nextCursor,10),"sessions":out,"interpretation":"Nur authentifizierte eigene Testkanal-GroupText-Beobachtungen; kein Zustell- oder tatsächlicher Hop-Nachweis."})
}
