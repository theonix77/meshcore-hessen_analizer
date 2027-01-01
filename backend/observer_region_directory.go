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
type regionSignalBucket struct{
 Lower float64 `json:"lower"`
 Upper float64 `json:"upper"`
 Count int64 `json:"count"`
}
type regionSignalDistribution struct {
 Samples int64 `json:"samples"`
 MissingOrInvalid int64 `json:"missing_or_invalid"`
 Minimum *float64 `json:"minimum,omitempty"`
 Maximum *float64 `json:"maximum,omitempty"`
 Mean *float64 `json:"mean,omitempty"`
 Buckets []regionSignalBucket `json:"buckets"`
}
type regionHourlyTraffic struct{
 Hour string `json:"hour"`
 Receipts int64 `json:"receipts"`
 UniqueFrames int64 `json:"unique_frames"`
 Observers int64 `json:"observers"`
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
 RSSI *regionSignalDistribution `json:"rssi_distribution,omitempty"`
 SNR *regionSignalDistribution `json:"snr_distribution,omitempty"`
 Hourly []regionHourlyTraffic `json:"hourly,omitempty"`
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
 // Freeze one repeatable-read snapshot for cross-table totals and bucket sums.
 tx,err:=db.BeginTx(ctx,&sql.TxOptions{Isolation:sql.LevelRepeatableRead,ReadOnly:true})
 if err!=nil{return out,err};defer tx.Rollback()
 // Use the database identity semantics already used by the Observer-detail
 // API. MIN supplies one deterministic label per grouped region/observer.
 where:="received_at>=? AND received_at<=?"
 args:=[]any{since,until}
 if region!=nil{where+=" AND region_code=?";args=append(args,*region)}
 group:=func(key,groupBy,extra string)([]regionReceiptStats,bool,error){
  // key, groupBy and extra are fixed server-owned expressions only.
  rows,err:=tx.QueryContext(ctx,"SELECT "+key+",COUNT(*),COUNT(DISTINCT observer_id),COUNT(DISTINCT CASE WHEN advert_verified=TRUE THEN advert_node_hash END),MIN(received_at),MAX(received_at),AVG(rssi),AVG(snr),MAX(id) FROM observer_observations WHERE "+where+extra+" GROUP BY "+groupBy+" ORDER BY COUNT(*) DESC,"+key+" LIMIT 101",args...)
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
 out.Regions,out.RegionsTruncated,err=group("MIN(region_code)","region_code","")
 if err!=nil||region==nil{return out,err}
 out.Observers,out.ObserversTruncated,err=group("MIN(observer_id)","observer_id","")
 if err!=nil{return out,err}
 out.Nodes,out.NodesTruncated,err=group("LOWER(HEX(advert_node_hash))","advert_node_hash"," AND advert_verified=TRUE AND advert_node_hash IS NOT NULL")
 if err!=nil{return out,err}
 // The existing ingest permits floating-point reported values in these
 // ranges. There is no documented zero/zero sentinel for all our sources,
 // so report zero as a stored value rather than silently deleting it.
 distribution:=func(column string,min,max,step int)(*regionSignalDistribution,error){
  valid:=column+" BETWEEN ? AND ?"
  // Column and step are fixed constants. User input is never SQL.
  var stats regionSignalDistribution;stats.Buckets=[]regionSignalBucket{}
  var lo,hi,mean sql.NullFloat64
  query:="SELECT COUNT(*),MIN("+column+"),MAX("+column+"),AVG("+column+") FROM observer_observations WHERE "+where+" AND "+valid
  bounds:=append(append([]any{},args...),min,max)
  if e:=tx.QueryRowContext(ctx,query,bounds...).Scan(&stats.Samples,&lo,&hi,&mean);e!=nil{return nil,e}
  if e:=tx.QueryRowContext(ctx,"SELECT COUNT(*) FROM observer_observations WHERE "+where,args...).Scan(&stats.MissingOrInvalid);e!=nil{return nil,e}
  stats.MissingOrInvalid-=stats.Samples
  stats.Minimum=sqlFloatOrNil(lo);stats.Maximum=sqlFloatOrNil(hi);stats.Mean=sqlFloatOrNil(mean)
  expr:="FLOOR("+column+"/"+strconv.Itoa(step)+")*"+strconv.Itoa(step)
  rows,e:=tx.QueryContext(ctx,"SELECT "+expr+",COUNT(*) FROM observer_observations WHERE "+where+" AND "+valid+" GROUP BY 1 ORDER BY 1",bounds...)
  if e!=nil{return nil,e};defer rows.Close()
  for rows.Next(){var bucket regionSignalBucket;if e=rows.Scan(&bucket.Lower,&bucket.Count);e!=nil{return nil,e};bucket.Upper=bucket.Lower+float64(step);stats.Buckets=append(stats.Buckets,bucket)}
  if e=rows.Err();e!=nil{return nil,e}
  return &stats,nil
 }
 if out.RSSI,err=distribution("rssi",-180,20,10);err!=nil{return out,err}
 if out.SNR,err=distribution("snr",-80,80,5);err!=nil{return out,err}
 // Raw retained receipts, not an hour-rollup; partial boundary hours are
 // naturally limited by the actual query window.
 rows,err:=tx.QueryContext(ctx,`SELECT DATE_FORMAT(received_at,'%Y-%m-%dT%H:00:00Z'),COUNT(*),COUNT(DISTINCT packet_fingerprint),COUNT(DISTINCT observer_id) FROM observer_observations WHERE `+where+` GROUP BY 1 ORDER BY 1`,args...)
 if err!=nil{return out,err};defer rows.Close()
 out.Hourly=[]regionHourlyTraffic{}
 for rows.Next(){var point regionHourlyTraffic;if err=rows.Scan(&point.Hour,&point.Receipts,&point.UniqueFrames,&point.Observers);err!=nil{return out,err};out.Hourly=append(out.Hourly,point)}
 return out,rows.Err()
}
