package main

// Independent ingestion of the documented CoreScope observer /neighbors
// report shape at 660cbbf5ff22177dd37b81de227a04f1977655f1 (main.go,
// handleNeighborsReport). Do not import GPL code, collect third-party
// neighbors' keys, or equate scope names with on-air transport bytes.
import (
 "context"
 "database/sql"
 "encoding/hex"
 "encoding/json"
 "errors"
 "net/http"
 "os"
 "regexp"
 "sort"
 "strconv"
 "strings"
 "time"
)
const scopeReportKind="sc_live"
const scopeReportTTL=7*24*time.Hour
var reportedScopeName=regexp.MustCompile("^[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}$")
type scopeReport struct{
 ObserverID string `json:"observer_id"`
 RepeaterID string `json:"repeater_id"`
 Region string `json:"region"`
 Broker string `json:"broker_source"`
 At time.Time `json:"reported_at"`
 Names []string `json:"reported_scope_names"`
 NameCasePreserved bool `json:"name_case_preserved"`
 Wildcard bool `json:"reported_wildcard"`
}
func parseScopeReport(topic string,body []byte,allowlist,filter,source string,now time.Time,retained bool)(scopeReport,error){
 invalid:=invalidObservationError{"Scope-Bericht nicht autorisiert, veraltet oder ungültig"}
 p:=strings.Split(topic,"/")
 if retained||len(body)>32768||len(p)!=4||p[0]!="meshcore"||p[3]!="neighbors"||!evidenceLabel(p[1],32)||!evidenceObserverID(p[2])||filter==""||!mqttTopicMatches(filter,topic){return scopeReport{},invalid}
 allow,e:=observerAllowlist(allowlist);if e!=nil||!allow[p[2]]{return scopeReport{},invalid}
 hash,ok:=observerIDPublicHash(p[2]);if !ok{return scopeReport{},invalid}
 var envelope struct{
  Origin string `json:"origin_id"`
  Timestamp json.RawMessage `json:"timestamp"`
  Self struct{Scopes *string `json:"scopes"`} `json:"self"`
 }
 if json.Unmarshal(body,&envelope)!=nil||envelope.Self.Scopes==nil||(envelope.Origin!=""&&!strings.EqualFold(envelope.Origin,p[2])){return scopeReport{},invalid}
 at:=reportedTime(envelope.Timestamp)
 if at==nil||at.After(now)||now.Sub(*at)>2*time.Minute||len(*envelope.Self.Scopes)>2048{return scopeReport{},invalid}
 names:=[]string{};seen:=map[string]bool{};wildcard:=false
 // Accept only documented name tokens (including # prefix and wildcard).
 // Unknown encodings fail closed instead of being interpreted as no scopes.
 for _,raw:=range strings.FieldsFunc(*envelope.Self.Scopes,func(r rune)bool{return r==' '||r==','||r=='\t'||r=='\n'||r=='\r'}){
  if raw=="*"||raw=="#*"{wildcard=true;continue}
  name:=strings.TrimPrefix(raw,"#")
  if !reportedScopeName.MatchString(name){return scopeReport{},invalid}
  if len(name)>=16 {if _,err:=hex.DecodeString(name);err==nil{return scopeReport{},invalid}}
  if !seen[name]{seen[name]=true;names=append(names,name)}
  if len(names)>64{return scopeReport{},invalid}
 }
 sort.Strings(names)
 return scopeReport{ObserverID:p[2],RepeaterID:hex.EncodeToString(hash),Region:p[1],Broker:source,At:at.UTC(),Names:names,NameCasePreserved:true,Wildcard:wildcard},nil
}

func decodeScopeReports(ctx context.Context,db evidenceQuerier,now time.Time)([]scopeReport,error){
 var rev string;var expiry time.Time;var encrypted []byte
 e:=db.QueryRowContext(ctx,"SELECT revision,expires_at,encrypted_rows FROM observer_evidence_catalog WHERE kind=?",scopeReportKind).Scan(&rev,&expiry,&encrypted)
 if errors.Is(e,sql.ErrNoRows)||e==nil&&!expiry.After(now){return []scopeReport{},nil}
 if e!=nil{return nil,e}
 key,e:=configAEAD(os.Getenv("ANALYZER_CONFIG_KEY"));if e!=nil{return nil,e}
 raw,e:=openEvidence(key,scopeReportKind,rev,expiry,encrypted);if e!=nil{return nil,e}
 var rows []scopeReport
 if strictEvidenceJSON(raw,&rows)!=nil||len(rows)>200{return nil,errors.New("Scope-Berichtskatalog ungültig")}
 return rows,nil
}
func(m *integrationManager) ingestScopeReport(ctx context.Context,topic string,body []byte,source string,retained bool)error{
 now:=time.Now().UTC();tx,e:=m.db.BeginTx(ctx,nil);if e!=nil{return e};defer tx.Rollback()
 var enabled bool;var observers,filters,brokers string
 e=tx.QueryRowContext(ctx,"SELECT (mqtt_enabled AND observer_enabled),observer_id,topic_filter,broker_url FROM integration_settings WHERE id=1 FOR UPDATE").Scan(&enabled,&observers,&filters,&brokers)
 if errors.Is(e,sql.ErrNoRows)||e==nil&&!enabled{return invalidObservationError{"Scope-Berichte deaktiviert"}};if e!=nil{return e}
 _,_,filter,e:=splitObserverFiltersAll(filters);if e!=nil||filter==""{return invalidObservationError{"Scope-Berichte nicht freigegeben"}}
 endpoints,e:=brokerEndpoints(brokers);if e!=nil{return e};known:=false
 for _,endpoint:=range endpoints{if brokerSourceID(endpoint)==source{known=true}}
 if !known{return invalidObservationError{"Scope-Berichtquelle nicht freigegeben"}}
 row,e:=parseScopeReport(topic,body,observers,filter,source,now,retained);if e!=nil{return e}
 // Match the exact public key to the latest signed ADVERT role; a topic or
 // a claimed origin alone does not establish a repeater identity.
 hash,_:=hex.DecodeString(row.RepeaterID);var role sql.NullInt64
 e=tx.QueryRowContext(ctx,`SELECT advert_role FROM observer_observations WHERE advert_node_hash=? AND advert_verified=TRUE AND received_at BETWEEN ? AND ? ORDER BY received_at DESC,id DESC LIMIT 1`,hash,now.Add(-30*24*time.Hour),now).Scan(&role)
 if errors.Is(e,sql.ErrNoRows)||e==nil&&(!role.Valid||role.Int64!=2){return invalidObservationError{"kein verifizierter Repeater zur Scope-Deklaration"}};if e!=nil{return e}
 allow,e:=observerAllowlist(observers);if e!=nil{return e}
 old,e:=decodeScopeReports(ctx,tx,now);if e!=nil{return e};rows:=make([]scopeReport,0,len(old)+1)
 found:=false
 for _,r:=range old{
  if !allow[r.ObserverID]||now.Sub(r.At)>scopeReportTTL{continue}
  if r.ObserverID==row.ObserverID&&r.Broker==row.Broker&&r.Region==row.Region{found=true;if row.At.After(r.At){r=row}}
  rows=append(rows,r)
 }
 if !found{rows=append(rows,row)}
 sort.SliceStable(rows,func(i,j int)bool{return rows[i].At.After(rows[j].At)})
 if len(rows)>200{rows=rows[:200]}
 raw,e:=json.Marshal(rows);if e!=nil{return e}
 for len(raw)>evidenceCatalogMax&&len(rows)>1{rows=rows[:len(rows)-1];raw,e=json.Marshal(rows);if e!=nil{return e}}
 if len(raw)>evidenceCatalogMax{return errors.New("Scope-Berichtskatalog zu groß")}
 key,e:=configAEAD(os.Getenv("ANALYZER_CONFIG_KEY"));if e!=nil{return e}
 rev,e:=randomHex(16);if e!=nil{return e}
 expiry:=now.Add(scopeReportTTL).Truncate(time.Second)
 data,e:=sealEvidence(key,scopeReportKind,rev,expiry,raw);if e!=nil{return e}
 _,e=tx.ExecContext(ctx,"INSERT INTO observer_evidence_catalog(kind,revision,expires_at,encrypted_rows) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE revision=VALUES(revision),expires_at=VALUES(expires_at),encrypted_rows=VALUES(encrypted_rows)",scopeReportKind,rev,expiry,data)
 if e!=nil{return e};return tx.Commit()
}
func(s *server) observerScopeReports(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"||!secureMHCRequest(r){http.Error(w,"Nicht berechtigt",403);return}
 q:=r.URL.Query()
 for key,v:=range q{if key!="repeater_id"||len(v)!=1{http.Error(w,"Ungültige Scope-Berichtsabfrage",400);return}}
 repeater:=q.Get("repeater_id")
 if q.Has("repeater_id"){b,err:=hex.DecodeString(repeater);if err!=nil||len(b)!=32||repeater!=strings.ToLower(repeater){http.Error(w,"Ungültige Repeater-Kennung",400);return}}
 allowed,e:=s.limit(r.Context(),"scope-reports:"+strconv.FormatUint(uint64(sess.id),10),30,true);if adminRateLimitRejected(w,e,allowed,"Scope-Berichtslimit erreicht"){return}
 ctx,cancel:=context.WithTimeout(r.Context(),5*time.Second);defer cancel()
 var enabled bool;var allowRaw,filters,brokers string
 e=s.adminDB().QueryRowContext(ctx,"SELECT (mqtt_enabled AND observer_enabled),observer_id,topic_filter,broker_url FROM integration_settings WHERE id=1").Scan(&enabled,&allowRaw,&filters,&brokers)
 if e!=nil&&!errors.Is(e,sql.ErrNoRows){http.Error(w,"Scope-Berichte nicht verfügbar",503);return}
 _,_,filter,fe:=splitObserverFiltersAll(filters);enabled=enabled&&fe==nil&&filter!=""
 type resultRow struct{RepeaterID string `json:"repeater_id"`;Region string `json:"region"`;Broker string `json:"broker_source"`;At time.Time `json:"reported_at"`;Names []string `json:"reported_scope_names"`;NameCasePreserved bool `json:"name_case_preserved"`;Wildcard bool `json:"reported_wildcard"`}
 out:=[]resultRow{}
 if enabled{
  now:=time.Now().UTC();rows,e:=decodeScopeReports(ctx,s.adminDB(),now);if e!=nil{http.Error(w,"Scope-Berichte nicht verfügbar",503);return}
  allow,e:=observerAllowlist(allowRaw);if e!=nil{http.Error(w,"Scope-Berichte nicht verfügbar",503);return}
  endpoints,e:=brokerEndpoints(brokers);if e!=nil{http.Error(w,"Scope-Berichte nicht verfügbar",503);return}
  sources:=map[string]bool{};for _,endpoint:=range endpoints{sources[brokerSourceID(endpoint)]=true}
  for _,x:=range rows{
   if (repeater==""||x.RepeaterID==repeater)&&allow[x.ObserverID]&&sources[x.Broker]&&now.Sub(x.At)<=scopeReportTTL&&!x.At.After(now)&&mqttTopicMatches(filter,"meshcore/"+x.Region+"/"+x.ObserverID+"/neighbors"){out=append(out,resultRow{x.RepeaterID,x.Region,x.Broker,x.At,x.Names,x.NameCasePreserved,x.Wildcard})}
  }
 }
 if _,e=s.adminDB().ExecContext(ctx,"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,?,UTC_TIMESTAMP(6))",sess.id,"observer_scope_reports_read");e!=nil{http.Error(w,"Scope-Berichte nicht verfügbar",503);return}
 writeJSON(w,map[string]any{"enabled":enabled,"source":"authorized_mqtt_self_scope_reports","rows":out})
}
