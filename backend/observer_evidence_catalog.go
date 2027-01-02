package main

import (
 "bytes"
 "context"
 "crypto/cipher"
 "crypto/rand"
 "database/sql"
 "encoding/hex"
 "encoding/json"
 "errors"
 "fmt"
 "io"
 "math"
 "net/http"
 "os"
 "regexp"
 "strconv"
 "strings"
 "time"
 "unicode"
 "unicode/utf8"
)

// Operator-approved reference data, separate from automatic packet ingest.
// No broker subscription or radio action is introduced by this catalog.
const evidenceCatalogMax = 100000
var evidenceHex=regexp.MustCompile("^[0-9a-f]{4}$")
var evidenceRevision=regexp.MustCompile("^[0-9a-f]{32}$")
var evidenceTime=regexp.MustCompile(`^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{3})?Z$`)
type catalogScopeRow struct {
 RepeaterID string `json:"repeater_id"`
 Source string `json:"source"`
 DeclaredAt string `json:"declared_at"`
 ScopeCodes []string `json:"scope_codes"`
 Wildcard *bool `json:"wildcard"`
 ObservationIDs []string `json:"observation_ids"`
}
type catalogGeoRow struct {
 ObserverID string `json:"observer_id"`
 Lat *float64 `json:"lat"`
 Lon *float64 `json:"lon"`
 Source string `json:"source"`
 VerifiedOn string `json:"verified_on"`
}
type catalogRFRow struct {
 ObserverID string `json:"observer_id"`
 Source string `json:"source"`
 Start string `json:"start"`
 End string `json:"end"`
 Frequency *float64 `json:"frequency_mhz"`
 Bandwidth *float64 `json:"bandwidth_khz"`
 SF *int `json:"sf"`
 CR *int `json:"cr"`
 TX *float64 `json:"tx_airtime_ms,omitempty"`
}
type evidenceCatalogInput struct {
 Revision string `json:"revision"`
 ConfirmAuthorized bool `json:"confirm_authorized"`
 Days int `json:"days"`
 Rows json.RawMessage `json:"rows"`
}
type evidenceCatalogResult struct {
 Kind string `json:"kind"`
 Revision string `json:"revision"`
 ExpiresAt string `json:"expires_at,omitempty"`
 Rows json.RawMessage `json:"rows"`
}
func validEvidenceKind(kind string)bool{return kind=="scope"||kind=="rf"||kind=="geo"}
func evidenceLabel(s string,max int)bool{
 return utf8.ValidString(s)&&strings.TrimSpace(s)==s&&len(s)>0&&utf8.RuneCountInString(s)<=max&&strings.IndexFunc(s,unicode.IsControl)<0
}
func evidenceObserverID(s string)bool{
 return evidenceLabel(s,128)&&len(s)<=128&&!strings.ContainsAny(s,"/#+,")
}
func evidenceInstant(s string)(time.Time,error){
 if !evidenceTime.MatchString(s){return time.Time{},errors.New("ungültige UTC-Zeit")}
 return time.Parse(time.RFC3339Nano,s)
}
func evidenceFloat(x *float64,min,max float64)bool{
 return x!=nil&&!math.IsNaN(*x)&&!math.IsInf(*x,0)&&*x>=min&&*x<=max
}
func strictEvidenceJSON(raw []byte,into any)error{
 if !utf8.Valid(raw){return errors.New("ungültiges UTF-8")}
 d:=json.NewDecoder(bytes.NewReader(raw));d.DisallowUnknownFields()
 if e:=d.Decode(into);e!=nil{return e}
 var extra any
 if e:=d.Decode(&extra);e!=io.EOF{return errors.New("zusätzliche JSON-Daten")}
 return nil
}

// Canonicalize only the typed allowlisted fields. No raw publisher payload,
// credentials, invented coordinates or inferred radio counters are kept.
func parseEvidenceCatalog(kind string,raw []byte,now time.Time)(json.RawMessage,[]string,error){
 bad:=errors.New("ungültige oder doppelte Katalogdaten")
 if !validEvidenceKind(kind)||len(raw)==0||len(raw)>evidenceCatalogMax{return nil,nil,bad}
 var rows []json.RawMessage
 if e:=strictEvidenceJSON(raw,&rows);e!=nil||rows==nil||len(rows)>200||(kind=="scope"&&len(rows)>20){return nil,nil,bad}
 if len(rows)==0{return json.RawMessage("[]"),[]string{},nil}
 result:=make([]json.RawMessage,0,len(rows));ids:=make([]string,0,len(rows));seen:=map[string]bool{}
 anchors:=map[string]bool{}
 for _,rawRow:=range rows{
  var id string
  var canonical []byte
  var err error
  switch kind {
  case "geo":
   var x catalogGeoRow
   if strictEvidenceJSON(rawRow,&x)!=nil||!evidenceObserverID(x.ObserverID)||!evidenceLabel(x.Source,160)||!evidenceFloat(x.Lat,-90,90)||!evidenceFloat(x.Lon,-180,180){return nil,nil,bad}
   d,e:=time.Parse("2006-01-02",x.VerifiedOn);if e!=nil||d.After(now)||d.Format("2006-01-02")!=x.VerifiedOn{return nil,nil,bad}
   id=x.ObserverID;canonical,err=json.Marshal(x)
  case "rf":
   var x catalogRFRow
   if strictEvidenceJSON(rawRow,&x)!=nil||!evidenceObserverID(x.ObserverID)||!evidenceLabel(x.Source,160)||!evidenceFloat(x.Frequency,100,1000)||!evidenceFloat(x.Bandwidth,7.8,500)||x.SF==nil||*x.SF<5||*x.SF>12||x.CR==nil||*x.CR<5||*x.CR>8{return nil,nil,bad}
   start,e1:=evidenceInstant(x.Start);end,e2:=evidenceInstant(x.End)
   if e1!=nil||e2!=nil||!end.After(start)||end.After(now)||end.Sub(start)>7*24*time.Hour||(x.TX!=nil&&!evidenceFloat(x.TX,0,float64(end.Sub(start))/float64(time.Millisecond))){return nil,nil,bad}
   id=x.ObserverID;canonical,err=json.Marshal(x)
  case "scope":
   var x catalogScopeRow
   if strictEvidenceJSON(rawRow,&x)!=nil||!publicNodeIDPattern.MatchString(x.RepeaterID)||!evidenceLabel(x.Source,160)||x.Wildcard==nil||x.ScopeCodes==nil||len(x.ScopeCodes)>64||x.ObservationIDs==nil||len(x.ObservationIDs)>20{return nil,nil,bad}
   d,e:=evidenceInstant(x.DeclaredAt);if e!=nil||d.After(now){return nil,nil,bad}
   local:=map[string]bool{}
   for _,code:=range x.ScopeCodes{if !evidenceHex.MatchString(code)||local[code]{return nil,nil,bad};local[code]=true}
   local=map[string]bool{}
   for _,a:=range x.ObservationIDs{
    n,e:=strconv.ParseUint(a,10,64);if e!=nil||n==0||strconv.FormatUint(n,10)!=a||local[a]{return nil,nil,bad}
    local[a]=true;anchors[a]=true
   }
   if len(anchors)>20{return nil,nil,bad}
   id=x.RepeaterID;canonical,err=json.Marshal(x)
  }
  if err!=nil||seen[id]{return nil,nil,bad}
  seen[id]=true;ids=append(ids,id);result=append(result,canonical)
 }
 b,e:=json.Marshal(result);if e!=nil||len(b)>evidenceCatalogMax{return nil,nil,bad}
 return b,ids,nil
}

func evidenceAAD(kind,revision string,expires time.Time)[]byte{
 return []byte("meshcore-evidence-v1:"+kind+":"+revision+":"+expires.UTC().Format(time.RFC3339))
}
func sealEvidence(aead cipher.AEAD,kind,revision string,expires time.Time,plain []byte)([]byte,error){
 nonce:=make([]byte,aead.NonceSize());if _,e:=io.ReadFull(rand.Reader,nonce);e!=nil{return nil,e}
 return aead.Seal(nonce,nonce,plain,evidenceAAD(kind,revision,expires)),nil
}
func openEvidence(aead cipher.AEAD,kind,revision string,expires time.Time,encrypted []byte)([]byte,error){
 if len(encrypted)<aead.NonceSize()+aead.Overhead()||len(encrypted)>evidenceCatalogMax+aead.NonceSize()+aead.Overhead(){return nil,errors.New("ungültiger Katalog")}
 return aead.Open(nil,encrypted[:aead.NonceSize()],encrypted[aead.NonceSize():],evidenceAAD(kind,revision,expires))
}

func (s *server) registerEvidenceCatalog(mux *http.ServeMux){
 mux.HandleFunc("GET /api/admin/observer/evidence-catalog",s.protected(s.readEvidenceCatalog,false))
 mux.HandleFunc("PUT /api/admin/observer/evidence-catalog",s.protected(s.writeEvidenceCatalog,true))
}
func (s *server) evidenceCatalogAllowed(w http.ResponseWriter,r *http.Request,sess adminSession,write bool)(string,bool){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",403);return "",false}
 if !secureMHCRequest(r){http.Error(w,"Katalog nur über HTTPS verfügbar",403);return "",false}
 kind:=r.URL.Query().Get("kind")
 if !validEvidenceKind(kind){http.Error(w,"Ungültiger Katalogtyp",400);return "",false}
 limit:=60;action:="read";if write{limit=10;action="write"}
 allowed,e:=s.limit(r.Context(),fmt.Sprintf("evidence-catalog:%s:%d",action,sess.id),limit,true)
 if adminRateLimitRejected(w,e,allowed,"Kataloglimit erreicht"){return "",false}
 return kind,true
}
func (s *server) readEvidenceCatalog(w http.ResponseWriter,r *http.Request,sess adminSession){
 kind,ok:=s.evidenceCatalogAllowed(w,r,sess,false);if !ok{return}
 ctx,cancel:=context.WithTimeout(r.Context(),5*time.Second);defer cancel()
 out:=evidenceCatalogResult{Kind:kind,Rows:json.RawMessage("[]")}
 var expiry time.Time
 var encrypted []byte
 e:=s.adminDB().QueryRowContext(ctx,"SELECT revision,expires_at,encrypted_rows FROM observer_evidence_catalog WHERE kind=?",kind).Scan(&out.Revision,&expiry,&encrypted)
 if e!=nil&&!errors.Is(e,sql.ErrNoRows){http.Error(w,"Katalog nicht verfügbar",503);return}
 now:=time.Now().UTC()
 if e==nil && expiry.After(now) {
  key,e:=configAEAD(os.Getenv("ANALYZER_CONFIG_KEY"));if e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
  plain,e:=openEvidence(key,kind,out.Revision,expiry,encrypted);if e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
  rows,ids,e:=parseEvidenceCatalog(kind,plain,now)
  if e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
  // A removed Observer permission must not expose old location/measurement data.
  if kind!="scope"{
   allow,e:=readEvidenceAllowlist(ctx,s.adminDB());if e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
   var items []json.RawMessage
   if json.Unmarshal(rows,&items)!=nil||len(items)!=len(ids){http.Error(w,"Katalog nicht verfügbar",503);return}
   filtered:=make([]json.RawMessage,0,len(items))
   for i,id:=range ids{if allow[id]{filtered=append(filtered,items[i])}}
   rows,_=json.Marshal(filtered)
  }
  out.Rows=rows;out.ExpiresAt=expiry.UTC().Format(time.RFC3339)
 }
 if _,e=s.adminDB().ExecContext(ctx,"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,?,UTC_TIMESTAMP(6))",sess.id,"observer_catalog_read");e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
 writeJSON(w,out)
}
type evidenceQuerier interface{
 QueryRowContext(context.Context,string,...any)*sql.Row
}
func readEvidenceAllowlist(ctx context.Context,db evidenceQuerier)(map[string]bool,error){
 var ids string
 e:=db.QueryRowContext(ctx,"SELECT observer_id FROM integration_settings WHERE id=1").Scan(&ids)
 if errors.Is(e,sql.ErrNoRows){return map[string]bool{},nil}
 if e!=nil{return nil,e}
 return observerAllowlist(ids)
}
func validateEvidenceIDs(ctx context.Context,tx *sql.Tx,kind string,ids []string)error{
 if len(ids)==0{return nil}
 if kind!="scope"{
  allow,e:=readEvidenceAllowlist(ctx,tx);if e!=nil{return e}
  for _,id:=range ids{if !allow[id]{return sql.ErrNoRows}}
  return nil
 }
 for _,id:=range ids{
  decoded,e:=hex.DecodeString(id);if e!=nil{return e}
  var verified int
  if e=tx.QueryRowContext(ctx,`SELECT 1 FROM observer_observations WHERE advert_node_hash=? AND advert_verified=TRUE AND advert_role=2 LIMIT 1`,decoded).Scan(&verified);e!=nil{return e}
 }
 return nil
}
func (s *server) writeEvidenceCatalog(w http.ResponseWriter,r *http.Request,sess adminSession){
 kind,ok:=s.evidenceCatalogAllowed(w,r,sess,true);if !ok{return}
 r.Body=http.MaxBytesReader(w,r.Body,evidenceCatalogMax+2048);defer r.Body.Close()
 raw,e:=io.ReadAll(r.Body);var in evidenceCatalogInput
 if e!=nil||strictEvidenceJSON(raw,&in)!=nil||!in.ConfirmAuthorized||(in.Revision!=""&&!evidenceRevision.MatchString(in.Revision)){
  http.Error(w,"Ausdrückliche Freigabe und gültige Katalogdaten erforderlich",400);return
 }
 now:=time.Now().UTC()
 rows,ids,e:=parseEvidenceCatalog(kind,in.Rows,now)
 if e!=nil||in.Days<1||in.Days>30{http.Error(w,"Ungültiger Katalog oder Aufbewahrung",400);return}
 cookie,e:=r.Cookie(adminCookie);if e!=nil{http.Error(w,"Nicht angemeldet",401);return}
 ctx,cancel:=context.WithTimeout(r.Context(),8*time.Second);defer cancel()
 tx,e:=s.adminDB().BeginTx(ctx,nil);if e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
 defer tx.Rollback()
 sessionHash:=digest(cookie.Value)
 var grant time.Time
 e=tx.QueryRowContext(ctx,"SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",sessionHash).Scan(&grant)
 if errors.Is(e,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return}
 if e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
 var old string
 e=tx.QueryRowContext(ctx,"SELECT revision FROM observer_evidence_catalog WHERE kind=? FOR UPDATE",kind).Scan(&old)
 if e!=nil&&!errors.Is(e,sql.ErrNoRows){http.Error(w,"Katalog nicht verfügbar",503);return}
 if old!=in.Revision{http.Error(w,"Katalog wurde geändert; erneut laden",409);return}
 if e=validateEvidenceIDs(ctx,tx,kind,ids);e!=nil{
  if errors.Is(e,sql.ErrNoRows){http.Error(w,"Nicht freigegebene oder nicht verifizierte Kennung",400)}else{http.Error(w,"Katalog nicht verfügbar",503)};return
 }
 out:=evidenceCatalogResult{Kind:kind,Rows:json.RawMessage("[]")}
 if len(ids)==0{
  _,e=tx.ExecContext(ctx,"DELETE FROM observer_evidence_catalog WHERE kind=?",kind)
 }else{
  key,keyErr:=configAEAD(os.Getenv("ANALYZER_CONFIG_KEY"));if keyErr!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
  out.Revision,e=randomHex(16);if e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
  expiry:=now.Add(time.Duration(in.Days)*24*time.Hour).Truncate(time.Second)
  encrypted,sealErr:=sealEvidence(key,kind,out.Revision,expiry,rows);if sealErr!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
  out.ExpiresAt=expiry.Format(time.RFC3339)
  _,e=tx.ExecContext(ctx,`INSERT INTO observer_evidence_catalog(kind,revision,expires_at,encrypted_rows) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE revision=VALUES(revision),expires_at=VALUES(expires_at),encrypted_rows=VALUES(encrypted_rows)`,kind,out.Revision,expiry,encrypted)
 }
 if e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
 if _,e=tx.ExecContext(ctx,"DELETE FROM admin_stepup_grants WHERE session_hash=?",sessionHash);e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
 event:="observer_catalog_replaced";if len(ids)==0{event="observer_catalog_deleted"}
 if e=auditTx(ctx,tx,sess.id,event);e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Katalog nicht verfügbar",503);return}
 // Mutation responses contain no reference data. Read requires a separate GET.
 writeJSON(w,out)
}

// No packet ingest is required for expiry. Expired encrypted snapshots are
// inaccessible immediately and physically deleted at startup/hourly.
func purgeEvidenceCatalog(ctx context.Context,db *sql.DB)error{
 _,e:=db.ExecContext(ctx,"DELETE FROM observer_evidence_catalog WHERE expires_at<=UTC_TIMESTAMP(6)")
 return e
}
func runEvidenceCatalogExpiry(ctx context.Context,db *sql.DB){
 ticker:=time.NewTicker(time.Hour);defer ticker.Stop()
 for{
  c,cancel:=context.WithTimeout(ctx,5*time.Second);_ =purgeEvidenceCatalog(c,db);cancel()
  select{case <-ctx.Done():return;case <-ticker.C:}
 }
}

// Verify the whole base table before writing schema_version(24). CREATE IF
// NOT EXISTS is safe to repeat but does not validate an existing table.
func validateEvidenceCatalogTable(ctx context.Context,db *sql.DB)error{
 required:=map[string]string{"kind":"varchar(8)","revision":"char(32)","expires_at":"datetime(6)","encrypted_rows":"mediumblob"}
 var engine string
 e:=db.QueryRowContext(ctx,"SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='observer_evidence_catalog'").Scan(&engine)
 if e!=nil{return e}
 if !strings.EqualFold(engine,"InnoDB"){return errors.New("Katalog benötigt InnoDB")}
 for name,want:=range required{
  var typ,nullable string
  e=db.QueryRowContext(ctx,"SELECT LOWER(COLUMN_TYPE),IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='observer_evidence_catalog' AND COLUMN_NAME=?",name).Scan(&typ,&nullable)
  if e!=nil{return e};if typ!=want||nullable!="NO"{return errors.New("abweichende Katalogspalte")}
 }
 var count int
 e=db.QueryRowContext(ctx,"SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='observer_evidence_catalog'").Scan(&count)
 if e!=nil{return e};if count!=len(required){return errors.New("abweichende Katalogspalten")}
 var columns string;var nonUnique,partial int
 e=db.QueryRowContext(ctx,`SELECT GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX),MIN(NON_UNIQUE),SUM(SUB_PART IS NOT NULL) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='observer_evidence_catalog' AND INDEX_NAME='PRIMARY'`).Scan(&columns,&nonUnique,&partial)
 if e!=nil{return e};if columns!="kind"||nonUnique!=0||partial!=0{return errors.New("abweichender Katalogprimärschlüssel")}
 return nil
}
