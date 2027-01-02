package main

// Independent public status ingestion based on the documented MQTT shape used
// by CoreScope cmd/ingestor/main.go at 660cbbf5ff22177dd37b81de227a04f1977655f1:
// meshcore/<region>/<observer>/status, radio="MHz,kHz,SF,CR", optional
// stats.uptime_secs and stats.tx_air_secs. No GPL/AGPL source code imported.
// A TLS broker and configured topic/allowlist authorize ingestion; the status
// reports themselves are not Ed25519-verified radio observations.

import (
 "context"
 "database/sql"
 "encoding/json"
 "errors"
 "math"
 "net/http"
 "os"
 "sort"
 "strconv"
 "strings"
 "time"
)

const rfStatusKind="rf_live"
const rfStatusMax=200
const rfStatusTTL=24*time.Hour
type rfStatusProfile struct {
 Frequency float64 `json:"frequency_mhz"`
 Bandwidth float64 `json:"bandwidth_khz"`
 SF int `json:"sf"`
 CR int `json:"cr"`
}
type rfStatusSample struct {
 ObserverID string `json:"observer_id"`
 Region string `json:"region"`
 Broker string `json:"broker_source"`
 At time.Time `json:"reported_at"`
 Profile rfStatusProfile `json:"profile"`
 Uptime *uint64 `json:"uptime_secs,omitempty"`
 TX *uint64 `json:"tx_air_secs,omitempty"`
}
type rfStatusRecord struct {
 Latest rfStatusSample `json:"latest"`
 Previous *rfStatusSample `json:"previous,omitempty"`
 // Compact, down-sampled counter anchors for the current uninterrupted profile.
 // Old encrypted records have no anchors; no retrospective values are invented.
 Rolling []rfCounterAnchor `json:"rolling,omitempty"`
}
type rfCounterAnchor struct {
 At int64 `json:"a"` // Unix milliseconds
 Uptime uint64 `json:"u"`
 TX uint64 `json:"t"`
}
type rfStatusView struct {
 rfStatusSample
 IntervalSeconds *uint64 `json:"interval_seconds,omitempty"`
 TXDeltaSeconds *uint64 `json:"tx_delta_seconds,omitempty"`
 TXPercent *float64 `json:"tx_percent,omitempty"`
 IntervalStart *time.Time `json:"interval_start,omitempty"`
 RollingStart *time.Time `json:"rolling_start,omitempty"`
 RollingSeconds *uint64 `json:"rolling_seconds,omitempty"`
 RollingTXSeconds *uint64 `json:"rolling_tx_seconds,omitempty"`
 RollingTXPercent *float64 `json:"rolling_tx_percent,omitempty"`
}

// Backwards compatible one-filter configuration. The optional second filter
// must be intentionally entered and saved using the existing step-up action.
// Disallow overlapping packet/status subscriptions when opting in.
func splitObserverFilters(raw string)(packet,status string,err error) {
 packet,status,_,err=splitObserverFiltersAll(raw);return
}
func splitObserverFiltersAll(raw string)(packet,status,neighbors string,err error){
 parts:=strings.Split(raw,";")
 if len(parts)==1{return strings.TrimSpace(parts[0]),"","",nil}
 if len(parts)>3{return "","","",errors.New("höchstens Paket-, Status- und Nachbarschaftsfilter getrennt durch Semikolon")}
 packet=strings.TrimSpace(parts[0])
 valid:=func(s,kind string)bool{
  p:=strings.Split(s,"/")
  if len(p)!=4||p[0]!="meshcore"||p[3]!=kind{return false}
  for _,v:=range p[1:3]{if v=="+"{continue};if v==""||strings.ContainsAny(v,"#+;\x00\r\n\t"){return false}}
  return true
 }
 if !valid(packet,"packets"){return "","","",errors.New("Zusatzquellen verlangen einen getrennten Paketfilter meshcore/REGION/OBSERVER/packets")}
 for _,raw:=range parts[1:]{
  filter:=strings.TrimSpace(raw)
  if status==""&&valid(filter,"status"){status=filter;continue}
  if neighbors==""&&valid(filter,"neighbors"){neighbors=filter;continue}
  return "","","",errors.New("Status- und Nachbarschaftsfilter müssen eindeutig und getrennt sein")
 }
 return packet,status,neighbors,nil
}

func parseRFStatusProfile(raw string)(rfStatusProfile,bool){
 parts:=strings.Split(raw,",");if len(parts)!=4||len(raw)>64{return rfStatusProfile{},false}
 f,e1:=strconv.ParseFloat(strings.TrimSpace(parts[0]),64);bw,e2:=strconv.ParseFloat(strings.TrimSpace(parts[1]),64)
 sf,e3:=strconv.Atoi(strings.TrimSpace(parts[2]));cr,e4:=strconv.Atoi(strings.TrimSpace(parts[3]))
 if e1!=nil||e2!=nil||e3!=nil||e4!=nil||math.IsNaN(f)||math.IsNaN(bw)||f<100||f>1000||bw<7.8||bw>500||sf<5||sf>12||cr<5||cr>8{return rfStatusProfile{},false}
 return rfStatusProfile{f,bw,sf,cr},true
}
func parseRFStatus(topic string,body []byte,allowlist,filter,source string,now time.Time,retained bool)(rfStatusSample,error){
 invalid:=invalidObservationError{"RF-Status nicht autorisiert, veraltet oder ungültig"}
 p:=strings.Split(topic,"/")
 if retained||len(body)>16384||len(p)!=4||p[0]!="meshcore"||p[3]!="status"||!evidenceLabel(p[1],32)||!evidenceObserverID(p[2])||filter==""||!mqttTopicMatches(filter,topic){return rfStatusSample{},invalid}
 allow,e:=observerAllowlist(allowlist);if e!=nil||!allow[p[2]]{return rfStatusSample{},invalid}
 var envelope struct {
  Radio string `json:"radio"`
  Timestamp json.RawMessage `json:"timestamp"`
  Uptime json.RawMessage `json:"uptime_secs"`
  TX json.RawMessage `json:"tx_air_secs"`
  Stats struct{ Uptime json.RawMessage `json:"uptime_secs"`;TX json.RawMessage `json:"tx_air_secs"` } `json:"stats"`
 }
 if json.Unmarshal(body,&envelope)!=nil{return rfStatusSample{},invalid}
 profile,ok:=parseRFStatusProfile(envelope.Radio)
 // Explicit publisher timestamp is mandatory; broker arrival alone does not
 // authenticate freshness, particularly when bridged retained flags are lost.
 at:=reportedTime(envelope.Timestamp)
 if !ok||at==nil||at.After(now)||now.Sub(*at)>2*time.Minute{return rfStatusSample{},invalid}
 counter:=func(nested,top json.RawMessage)*uint64{
  if len(nested)>0{top=nested};if len(top)==0{return nil}
  var n uint64
  if json.Unmarshal(top,&n)!=nil||strings.TrimSpace(string(top))=="null"||n>4294967295{return nil}
  return &n
 }
 up,tx:=counter(envelope.Stats.Uptime,envelope.Uptime),counter(envelope.Stats.TX,envelope.TX)
 if up==nil||tx==nil||*tx>*up{up=nil;tx=nil}
 return rfStatusSample{ObserverID:p[2],Region:p[1],Broker:source,At:at.UTC(),Profile:profile,Uptime:up,TX:tx},nil
}

// statusView preserves the previous two-report interval semantics.
func statusView(r rfStatusRecord)rfStatusView{
 x:=rfStatusView{rfStatusSample:r.Latest}
 a,b:=r.Previous,r.Latest
 if a==nil||a.ObserverID!=b.ObserverID||a.Broker!=b.Broker||a.Region!=b.Region||a.Profile!=b.Profile||a.Uptime==nil||a.TX==nil||b.Uptime==nil||b.TX==nil||*b.Uptime<=*a.Uptime||*b.TX<*a.TX{return x}
 wall:=b.At.Sub(a.At).Seconds()
 up,tx:=*b.Uptime-*a.Uptime,*b.TX-*a.TX
 // Reboot, rollover, stale/excessive gaps and implausible counter jumps
 // remain unknown. RF profile equality at the endpoints is not proof of
 // constant RF configuration between the samples.
 if wall<5||wall>3600||math.Abs(float64(up)-wall)>math.Max(5,wall*.05)||tx>up{return x}
 percent:=float64(tx)*100/float64(up)
 x.IntervalSeconds=&up;x.TXDeltaSeconds=&tx;x.TXPercent=&percent
 start:=a.At;x.IntervalStart=&start
 return x
}

func updateRFStatus(records []rfStatusRecord,sample rfStatusSample,now time.Time,allow map[string]bool)[]rfStatusRecord{
 out:=make([]rfStatusRecord,0,len(records)+1);found:=false
 for _,r:=range records{
  old:=r.Latest
  if !allow[old.ObserverID]||now.Sub(old.At)>rfStatusTTL{continue}
  if old.ObserverID==sample.ObserverID&&old.Broker==sample.Broker&&old.Region==sample.Region{
   found=true
   if sample.At.Sub(old.At)>=5*time.Second{
    previous:=old
    next:=rfStatusRecord{Latest:sample,Previous:&previous}
    next.Rolling=nextRFCounterAnchors(r,next)
    r=next
   }
  }
  out=append(out,r)
 }
 if !found&&allow[sample.ObserverID]{out=append(out,rfStatusRecord{Latest:sample})}
 sort.SliceStable(out,func(i,j int)bool{return out[i].Latest.At.After(out[j].Latest.At)})
 if len(out)>rfStatusMax{out=out[:rfStatusMax]}
 return out
}

func decodeRFStatus(ctx context.Context,db evidenceQuerier,now time.Time)([]rfStatusRecord,error){
 var revision string;var expiry time.Time;var encrypted []byte
 e:=db.QueryRowContext(ctx,"SELECT revision,expires_at,encrypted_rows FROM observer_evidence_catalog WHERE kind=?",rfStatusKind).Scan(&revision,&expiry,&encrypted)
 if errors.Is(e,sql.ErrNoRows)||e==nil&&!expiry.After(now){return []rfStatusRecord{},nil}
 if e!=nil{return nil,e}
 key,e:=configAEAD(os.Getenv("ANALYZER_CONFIG_KEY"));if e!=nil{return nil,e}
 raw,e:=openEvidence(key,rfStatusKind,revision,expiry,encrypted);if e!=nil{return nil,e}
 var rows []rfStatusRecord
 if strictEvidenceJSON(raw,&rows)!=nil||len(rows)>rfStatusMax{return nil,errors.New("RF-Statuskatalog ungültig")}
 return rows,nil
}

func (m *integrationManager) ingestRFStatus(ctx context.Context,topic string,body []byte,source string,retained bool)error{
 now:=time.Now().UTC()
 tx,e:=m.db.BeginTx(ctx,nil);if e!=nil{return e};defer tx.Rollback()
 var enabled bool;var observers,filters,brokers string
 // Serialize with the explicit administrator configuration update, so an
 // old callback cannot write once permission or scope has been removed.
 e=tx.QueryRowContext(ctx,"SELECT (mqtt_enabled AND observer_enabled),observer_id,topic_filter,broker_url FROM integration_settings WHERE id=1 FOR UPDATE").Scan(&enabled,&observers,&filters,&brokers)
 if errors.Is(e,sql.ErrNoRows)||e==nil&&!enabled{return invalidObservationError{"RF-Status deaktiviert"}}
 if e!=nil{return e}
 _,status,e:=splitObserverFilters(filters);if e!=nil||status==""{return invalidObservationError{"RF-Status nicht freigegeben"}}
 endpoints,e:=brokerEndpoints(brokers);if e!=nil{return e};known:=false
 for _,endpoint:=range endpoints{if brokerSourceID(endpoint)==source{known=true}}
 if !known{return invalidObservationError{"RF-Statusquelle nicht freigegeben"}}
 sample,e:=parseRFStatus(topic,body,observers,status,source,now,retained);if e!=nil{return e}
 allow,e:=observerAllowlist(observers);if e!=nil{return e}
 records,e:=decodeRFStatus(ctx,tx,now);if e!=nil{return e}
 records=updateRFStatus(records,sample,now,allow)
 raw,e:=json.Marshal(records);if e!=nil{return e}
 // Keep the encrypted shared store within the existing envelope limit,
 // trimming only the oldest records and never silently modifying a sample.
 // Prefer retaining each source's latest report over optional older anchors.
 for i:=len(records)-1;i>=0&&len(raw)>evidenceCatalogMax;i--{
  if len(records[i].Rolling)==0{continue}
  records[i].Rolling=nil
  raw,e=json.Marshal(records);if e!=nil{return e}
 }
 for len(raw)>evidenceCatalogMax&&len(records)>1{records=records[:len(records)-1];raw,e=json.Marshal(records);if e!=nil{return e}}
 if len(raw)>evidenceCatalogMax{return errors.New("RF-Statuskatalog zu groß")}
 key,e:=configAEAD(os.Getenv("ANALYZER_CONFIG_KEY"));if e!=nil{return e}
 revision,e:=randomHex(16);if e!=nil{return e}
 expiry:=now.Add(rfStatusTTL).Truncate(time.Second)
 data,e:=sealEvidence(key,rfStatusKind,revision,expiry,raw);if e!=nil{return e}
 _,e=tx.ExecContext(ctx,"INSERT INTO observer_evidence_catalog(kind,revision,expires_at,encrypted_rows) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE revision=VALUES(revision),expires_at=VALUES(expires_at),encrypted_rows=VALUES(encrypted_rows)",rfStatusKind,revision,expiry,data)
 if e!=nil{return e};return tx.Commit()
}

func(s *server) observerRFStatus(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"||!secureMHCRequest(r){http.Error(w,"Nicht berechtigt",403);return}
 allowed,e:=s.limit(r.Context(),"rf-status:"+strconv.FormatUint(uint64(sess.id),10),60,true)
 if adminRateLimitRejected(w,e,allowed,"RF-Statuslimit erreicht"){return}
 ctx,cancel:=context.WithTimeout(r.Context(),5*time.Second);defer cancel()
 var enabled bool;var allowRaw,filters,brokers string
 e=s.adminDB().QueryRowContext(ctx,"SELECT (mqtt_enabled AND observer_enabled),observer_id,topic_filter,broker_url FROM integration_settings WHERE id=1").Scan(&enabled,&allowRaw,&filters,&brokers)
 if e!=nil&&!errors.Is(e,sql.ErrNoRows){http.Error(w,"RF-Status nicht verfügbar",503);return}
 _,filter,filterErr:=splitObserverFilters(filters)
 enabled=enabled&&filterErr==nil&&filter!=""
 views:=[]rfStatusView{}
 if enabled{
  now:=time.Now().UTC();rows,e:=decodeRFStatus(ctx,s.adminDB(),now);if e!=nil{http.Error(w,"RF-Status nicht verfügbar",503);return}
  allow,e:=observerAllowlist(allowRaw);if e!=nil{http.Error(w,"RF-Status nicht verfügbar",503);return}
  endpoints,e:=brokerEndpoints(brokers);if e!=nil{http.Error(w,"RF-Status nicht verfügbar",503);return}
  sources:=map[string]bool{};for _,endpoint:=range endpoints{sources[brokerSourceID(endpoint)]=true}
  for _,row:=range rows{
   x:=row.Latest
   if sources[x.Broker]&&allow[x.ObserverID]&&now.Sub(x.At)<=rfStatusTTL&&!x.At.After(now)&&mqttTopicMatches(filter,"meshcore/"+x.Region+"/"+x.ObserverID+"/status"){views=append(views,rollingRFStatusView(row,now))}
  }
 }
 if _,e=s.adminDB().ExecContext(ctx,"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,?,UTC_TIMESTAMP(6))",sess.id,"observer_rf_status_read");e!=nil{http.Error(w,"RF-Status nicht verfügbar",503);return}
 writeJSON(w,map[string]any{"enabled":enabled,"rows":views,"source":"authorized_mqtt_reported_status"})
}
