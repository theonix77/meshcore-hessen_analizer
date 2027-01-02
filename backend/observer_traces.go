package main

import (
 "context"
 "database/sql"
 "encoding/json"
 "errors"
 "math"
 "net/http"
 "strconv"
 "strings"
 "time"
)

type observerTraceReceipt struct {
 ID string `json:"id"`
 ObserverID string `json:"observer_id"`
 Region string `json:"region"`
 ReceivedAt string `json:"received_at"`
 Fingerprint string `json:"packet_fingerprint"`
 HashSize *uint8 `json:"hash_size,omitempty"`
 HopCount *uint8 `json:"hop_count,omitempty"`
 PathHashes []string `json:"path_hashes"`
 ForwardedSNRs *[]float64 `json:"forwarded_snr_db,omitempty"`
 RSSI *float64 `json:"rssi,omitempty"`
 SNR *float64 `json:"snr,omitempty"`
}
type observerTraceDetail struct {
 Source string `json:"source"`
 TraceTag uint32 `json:"trace_tag"`
 WindowHours int `json:"window_hours"`
 Receipts []observerTraceReceipt `json:"receipts"`
 Truncated bool `json:"truncated"`
 NextBefore string `json:"next_before,omitempty"`
}
func observerTraceParameters(values map[string][]string)(uint32,int,uint64,error){
 rawTag:=strings.TrimSpace(firstQuery(values,"tag"))
 parsed,err:=strconv.ParseUint(rawTag,10,32)
 if err!=nil{return 0,0,0,errors.New("Ungültiger TRACE-Tag")}
 hours,err:=observerSummaryHours(strings.TrimSpace(firstQuery(values,"hours")))
 if err!=nil{return 0,0,0,err}
 var before uint64
 if raw:=strings.TrimSpace(firstQuery(values,"before"));raw!=""{
  before,err=strconv.ParseUint(raw,10,64)
  if err!=nil||before==0{return 0,0,0,errors.New("Ungültiger TRACE-Cursor")}
 }
 return uint32(parsed),hours,before,nil
}
func firstQuery(values map[string][]string,key string)string{
 if entries:=values[key];len(entries)>0{return entries[0]}
 return ""
}
func (s *server) registerObserverTraces(mux *http.ServeMux){
 mux.HandleFunc("GET /api/admin/observer/traces",s.protected(func(w http.ResponseWriter,r *http.Request,sess adminSession){
  if sess.role!="admin"{http.Error(w,"Nicht berechtigt",http.StatusForbidden);return}
  tag,hours,before,err:=observerTraceParameters(r.URL.Query())
  if err!=nil{http.Error(w,err.Error(),http.StatusBadRequest);return}
  ctx,cancel:=context.WithTimeout(r.Context(),5*time.Second);defer cancel()
  detail,err:=loadObserverTraceDetail(ctx,s.adminDB(),tag,hours,before)
  if err!=nil{http.Error(w,"TRACE-Details nicht verfügbar",http.StatusServiceUnavailable);return}
  writeJSON(w,detail)
 },false))
}
func loadObserverTraceDetail(ctx context.Context,db *sql.DB,tag uint32,hours int,before uint64)(observerTraceDetail,error){
 result:=observerTraceDetail{Source:"admin_observer_metadata",TraceTag:tag,WindowHours:hours,Receipts:[]observerTraceReceipt{}}
 since:=time.Now().UTC().Add(-time.Duration(hours)*time.Hour)
 rows,err:=db.QueryContext(ctx,`SELECT id,observer_id,region_code,received_at,
  LOWER(LEFT(HEX(packet_fingerprint),16)),hash_size,hop_count,path_hashes,trace_forwarded_snrs,rssi,snr
  FROM observer_observations
  WHERE trace_tag=? AND received_at>=? AND (?=0 OR id<?)
  ORDER BY id DESC LIMIT 51`,tag,since,before,before)
 if err!=nil{return result,err}
 defer rows.Close()
 for rows.Next(){
  var x observerTraceReceipt
  var receiptID uint64
  var at time.Time
  var hashSize,hopCount sql.NullInt64
  var pathJSON,forwardedJSON []byte
  var rssi,snr sql.NullFloat64
  if err:=rows.Scan(&receiptID,&x.ObserverID,&x.Region,&at,&x.Fingerprint,&hashSize,&hopCount,&pathJSON,&forwardedJSON,&rssi,&snr);err!=nil{return result,err}
  x.ID=strconv.FormatUint(receiptID,10)
  x.ReceivedAt=at.UTC().Format(time.RFC3339Nano)
  x.HashSize=sqlByteOrNil(hashSize);x.HopCount=sqlByteOrNil(hopCount)
  x.RSSI=sqlFloatOrNil(rssi);x.SNR=sqlFloatOrNil(snr)
  x.PathHashes=[]string{}
  if len(pathJSON)>0&&string(pathJSON)!="null"{
   if err:=json.Unmarshal(pathJSON,&x.PathHashes);err!=nil{return result,err}
   if len(x.PathHashes)>64{return result,errors.New("TRACE-Pfad überschreitet die Speichergrenze")}
  }
  if len(forwardedJSON)>0&&string(forwardedJSON)!="null"{
   var snrs []float64
   if err:=json.Unmarshal(forwardedJSON,&snrs);err!=nil||snrs==nil||len(snrs)>len(x.PathHashes)||len(snrs)>63{return result,errors.New("ungültige TRACE-SNR-Metadaten")}
   for _,value:=range snrs{if math.IsNaN(value)||math.IsInf(value,0)||value< -32||value>31.75||math.Trunc(value*4)!=value*4{return result,errors.New("ungültiger TRACE-SNR-Wert")}}
   x.ForwardedSNRs=&snrs
  }
  result.Receipts=append(result.Receipts,x)
 }
 if err:=rows.Err();err!=nil{return result,err}
 if len(result.Receipts)>50{
  result.Truncated=true
  result.Receipts=result.Receipts[:50]
  result.NextBefore=result.Receipts[len(result.Receipts)-1].ID
 }
 return result,nil
}
