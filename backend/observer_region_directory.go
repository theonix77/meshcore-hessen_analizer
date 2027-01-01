package main

import (
 "context"
 "database/sql"
 "net/http"
 "strconv"
 "time"
)

// Read-only directory over existing authorized receipt metadata. Receipt
// region codes are neither IATA airport identifiers nor geographic borders.
const observerRegionLimit=100
type regionReceiptStats struct {
 Key string `json:"key"`
 Receipts int64 `json:"receipts"`
 Observers int64 `json:"observers"`
 VerifiedNodes int64 `json:"verified_nodes"`
 First string `json:"first_seen"`
 Last string `json:"last_seen"`
 AverageRSSI *float64 `json:"average_rssi,omitempty"`
 AverageSNR *float64 `json:"average_snr,omitempty"`
 ReceiptID string `json:"receipt_id"`
}
type observerRegionDirectory struct {
 Source string `json:"source"`
 Hours int `json:"hours"`
 Since string `json:"since"`
 Until string `json:"until"`
 Region *string `json:"region,omitempty"`
 Regions []regionReceiptStats `json:"regions"`
 Observers []regionReceiptStats `json:"observers"`
 Nodes []regionReceiptStats `json:"nodes"`
 RegionsTruncated bool `json:"regions_truncated"`
 ObserversTruncated bool `json:"observers_truncated"`
 NodesTruncated bool `json:"nodes_truncated"`
}
func (s *server) observerRegionDirectory(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",403);return}
 q:=r.URL.Query()
 for key,values:=range q{if (key!="hours"&&key!="region")||len(values)!=1{http.Error(w,"Ungültige Regionsabfrage",400);return}}
 hours,err:=observerSummaryHours(q.Get("hours"))
 if err!=nil{http.Error(w,"Ungültiger Zeitraum",400);return}
 var region *string
 if q.Has("region"){value:=q.Get("region");if value!=""&&!routeSearchRegion.MatchString(value){http.Error(w,"Ungültiger Regionscode",400);return};region=&value}
 ctx,cancel:=context.WithTimeout(r.Context(),6*time.Second);defer cancel()
 result,err:=loadObserverRegionDirectory(ctx,s.adminDB(),hours,region)
 if err!=nil{http.Error(w,"Regionsverzeichnis nicht verfügbar",503);return}
 w.Header().Set("Cache-Control","no-store")
 writeJSON(w,result)
}
func loadObserverRegionDirectory(ctx context.Context,db *sql.DB,hours int,region *string)(observerRegionDirectory,error){
 until:=time.Now().UTC();since:=until.Add(-time.Duration(hours)*time.Hour)
 out:=observerRegionDirectory{Source:"admin_observer_metadata",Hours:hours,Since:since.Format(time.RFC3339Nano),Until:until.Format(time.RFC3339Nano),Region:region,
 Regions:[]regionReceiptStats{},Observers:[]regionReceiptStats{},Nodes:[]regionReceiptStats{}}
 // Use the database identity semantics already used by the Observer-detail
 // API. MIN supplies one deterministic label per grouped region/observer.
 where:="received_at>=? AND received_at<=?"
 args:=[]any{since,until}
 if region!=nil{where+=" AND region_code=?";args=append(args,*region)}
 group:=func(key,groupBy,extra string)([]regionReceiptStats,bool,error){
  // key, groupBy and extra are fixed server-owned expressions only.
  rows,err:=db.QueryContext(ctx,"SELECT "+key+",COUNT(*),COUNT(DISTINCT observer_id),COUNT(DISTINCT CASE WHEN advert_verified=TRUE THEN advert_node_hash END),MIN(received_at),MAX(received_at),AVG(rssi),AVG(snr),MAX(id) FROM observer_observations WHERE "+where+extra+" GROUP BY "+groupBy+" ORDER BY COUNT(*) DESC,"+key+" LIMIT 101",args...)
  if err!=nil{return nil,false,err};defer rows.Close()
  result:=[]regionReceiptStats{};truncated:=false
  for rows.Next(){
   var row regionReceiptStats;var first,last time.Time;var rssi,snr sql.NullFloat64;var id uint64
   if err=rows.Scan(&row.Key,&row.Receipts,&row.Observers,&row.VerifiedNodes,&first,&last,&rssi,&snr,&id);err!=nil{return nil,false,err}
   if len(result)==observerRegionLimit{truncated=true;break}
   row.First=first.UTC().Format(time.RFC3339Nano);row.Last=last.UTC().Format(time.RFC3339Nano);row.AverageRSSI=sqlFloatOrNil(rssi);row.AverageSNR=sqlFloatOrNil(snr);row.ReceiptID=strconv.FormatUint(id,10)
   result=append(result,row)
  }
  return result,truncated,rows.Err()
 }
 var err error
 out.Regions,out.RegionsTruncated,err=group("MIN(region_code)","region_code","")
 if err!=nil||region==nil{return out,err}
 out.Observers,out.ObserversTruncated,err=group("MIN(observer_id)","observer_id","")
 if err!=nil{return out,err}
 out.Nodes,out.NodesTruncated,err=group("LOWER(HEX(advert_node_hash))","advert_node_hash"," AND advert_verified=TRUE AND advert_node_hash IS NOT NULL")
 return out,err
}
