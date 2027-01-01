package main

import (
 "context"
 "database/sql"
 "net/http"
 "strconv"
 "sort"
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
type regionPathCount struct{
 Value int `json:"value"`
 Receipts int64 `json:"receipts"`
}
type regionPathCategories struct{
 Hashed int64 `json:"hashed"`
 Empty int64 `json:"empty"`
 Trace int64 `json:"trace"`
 Unclassified int64 `json:"unclassified"`
}
func (c *regionPathCategories) add(category string,n int64){
 switch category{case "hashed":c.Hashed+=n;case "empty":c.Empty+=n;case "trace":c.Trace+=n;default:c.Unclassified+=n}
}
type regionPathHour struct{
 Hour string `json:"hour"`
 regionPathCategories
 MultiByte int64 `json:"multi_byte"`
}
type regionPathDistribution struct{
 regionPathCategories
 Widths []regionPathCount `json:"widths"`
 Lengths []regionPathCount `json:"lengths"`
 Hourly []regionPathHour `json:"hourly"`
}
type regionHourlyTraffic struct{
 Hour string `json:"hour"`
 Receipts int64 `json:"receipts"`
 UniqueFrames int64 `json:"unique_frames"`
 Observers int64 `json:"observers"`
 RSSISamples int64 `json:"rssi_samples"`
 SNRSamples int64 `json:"snr_samples"`
 AverageRSSI *float64 `json:"average_rssi,omitempty"`
 AverageSNR *float64 `json:"average_snr,omitempty"`
}
type regionTrafficPoint struct{
 Region string `json:"region"`
 Hour string `json:"hour"`
 Receipts int64 `json:"receipts"`
}
type regionTrafficOverview struct{
 Total int64 `json:"total"`
 UniqueFrames int64 `json:"unique_frames"`
 Observers int64 `json:"observers"`
 RegionGroups int64 `json:"region_groups"`
 Hourly []regionHourlyTraffic `json:"hourly"`
 Regions []regionTrafficPoint `json:"regions"`
}
type regionNodeRole struct{
 Role uint8 `json:"role"`
 Nodes int64 `json:"nodes"`
}
type observerRankRegion struct{
 Region string `json:"region"`
 Receipts int64 `json:"receipts"`
}
type observerRankRegions struct{
 ObserverID string `json:"observer_id"`
 Regions []observerRankRegion `json:"regions"`
 Truncated bool `json:"truncated"`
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
 Paths *regionPathDistribution `json:"path_distribution,omitempty"`
 Traffic *regionTrafficOverview `json:"traffic_overview,omitempty"`
 NodeRoles []regionNodeRole `json:"node_roles"`
 ObserverRegions []observerRankRegions `json:"observer_regions,omitempty"`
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
 Regions:[]regionReceiptStats{},Observers:[]regionReceiptStats{},Nodes:[]regionReceiptStats{},NodeRoles:[]regionNodeRole{}}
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
 if err!=nil{return out,err}
 out.Observers,out.ObserversTruncated,err=group("MIN(observer_id)","observer_id","")
 if err!=nil{return out,err}
 if region!=nil{
 out.Nodes,out.NodesTruncated,err=group("LOWER(HEX(advert_node_hash))","advert_node_hash"," AND advert_verified=TRUE AND advert_node_hash IS NOT NULL")
 if err!=nil{return out,err}
 }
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
 // A changing ADVERT role must not count one node in two groups. Use the
 // latest verified receipt inside the selected window and region (if set).
 roleRows,e:=tx.QueryContext(ctx,`SELECT role_key,COUNT(*) FROM (SELECT CASE WHEN advert_role BETWEEN 0 AND 255 THEN advert_role ELSE 255 END AS role_key,ROW_NUMBER() OVER(PARTITION BY advert_node_hash ORDER BY received_at DESC,id DESC) AS position_no FROM observer_observations WHERE `+where+` AND advert_verified=TRUE AND OCTET_LENGTH(advert_node_hash)=32) AS latest WHERE position_no=1 GROUP BY role_key ORDER BY role_key`,args...)
 if e!=nil{return out,e};defer roleRows.Close()
 for roleRows.Next(){var p regionNodeRole;if e=roleRows.Scan(&p.Role,&p.Nodes);e!=nil{return out,e};out.NodeRoles=append(out.NodeRoles,p)}
 if e=roleRows.Err();e!=nil{return out,e};roleRows.Close()
 if region==nil{
  out.ObserverRegions,err=loadObserverRankRegions(ctx,tx,since,until)
  if err!=nil{return out,err}
  out.Traffic,err=loadRegionTrafficOverview(ctx,tx,since,until);return out,err
 }
 // Raw retained receipts, not an hour-rollup; partial boundary hours are
 // naturally limited by the actual query window.
 rows,err:=tx.QueryContext(ctx,`SELECT DATE_FORMAT(received_at,'%Y-%m-%dT%H:00:00Z'),COUNT(*),COUNT(DISTINCT packet_fingerprint),COUNT(DISTINCT observer_id),COUNT(CASE WHEN rssi BETWEEN -180 AND 20 THEN rssi END),COUNT(CASE WHEN snr BETWEEN -80 AND 80 THEN snr END),AVG(CASE WHEN rssi BETWEEN -180 AND 20 THEN rssi END),AVG(CASE WHEN snr BETWEEN -80 AND 80 THEN snr END) FROM observer_observations WHERE `+where+` GROUP BY 1 ORDER BY 1`,args...)
 if err!=nil{return out,err};defer rows.Close()
 out.Hourly=[]regionHourlyTraffic{}
 for rows.Next(){var point regionHourlyTraffic;var rssi,snr sql.NullFloat64;if err=rows.Scan(&point.Hour,&point.Receipts,&point.UniqueFrames,&point.Observers,&point.RSSISamples,&point.SNRSamples,&rssi,&snr);err!=nil{return out,err};point.AverageRSSI=sqlFloatOrNil(rssi);point.AverageSNR=sqlFloatOrNil(snr);out.Hourly=append(out.Hourly,point)}
 if err=rows.Err();err!=nil{return out,err};rows.Close()
 // Only validated stored v1 header dimensions and an array of matching length
 // contribute to ordinary path distributions. TRACE targets and SNR progress
 // are separate; an empty path contributes no width. Other legacy metadata
 // remains unclassified. Header path length is not distance or delivered hops.
 profile:=`CASE
 WHEN packet_version=0 AND packet_type=9 AND trace_tag BETWEEN 0 AND 4294967295 THEN 'trace'
 WHEN packet_version=0 AND packet_type BETWEEN 0 AND 15 AND packet_type<>9 AND trace_tag IS NULL AND route_type BETWEEN 0 AND 3 AND hash_size BETWEEN 1 AND 3 AND hop_count BETWEEN 0 AND 63 AND hash_size*hop_count<=64 AND JSON_TYPE(path_hashes)='ARRAY' AND JSON_LENGTH(path_hashes)=hop_count
 THEN CASE WHEN hop_count=0 THEN 'empty' ELSE 'hashed' END
 ELSE 'unclassified' END`
 rows,err=tx.QueryContext(ctx,`SELECT hour_key,category,CASE WHEN category='hashed' THEN hash_size ELSE 0 END AS width_value,CASE WHEN category='hashed' THEN hop_count ELSE 0 END AS length_value,COUNT(*) FROM (SELECT DATE_FORMAT(received_at,'%Y-%m-%dT%H:00:00Z') AS hour_key,`+profile+` AS category,hash_size,hop_count FROM observer_observations WHERE `+where+`) AS classified GROUP BY hour_key,category,width_value,length_value ORDER BY hour_key`,args...)
 if err!=nil{return out,err};defer rows.Close()
 paths:=regionPathDistribution{Widths:[]regionPathCount{},Lengths:[]regionPathCount{},Hourly:[]regionPathHour{}}
 widths:=map[int]int64{};lengths:=map[int]int64{};hourly:=map[string]*regionPathHour{}
 for rows.Next(){
  var hour,cat string;var width,length int;var n int64
  if err=rows.Scan(&hour,&cat,&width,&length,&n);err!=nil{return out,err}
  paths.add(cat,n);point:=hourly[hour];if point==nil{point=&regionPathHour{Hour:hour};hourly[hour]=point};point.add(cat,n)
  if cat=="hashed"{widths[width]+=n;lengths[length]+=n;if width>1{point.MultiByte+=n}}
  if cat=="empty"{lengths[0]+=n}
 }
 if err=rows.Err();err!=nil{return out,err}
 for k,n:=range widths{paths.Widths=append(paths.Widths,regionPathCount{Value:k,Receipts:n})}
 for k,n:=range lengths{paths.Lengths=append(paths.Lengths,regionPathCount{Value:k,Receipts:n})}
 for _,point:=range hourly{paths.Hourly=append(paths.Hourly,*point)}
 sort.Slice(paths.Widths,func(i,j int)bool{return paths.Widths[i].Value<paths.Widths[j].Value})
 sort.Slice(paths.Lengths,func(i,j int)bool{return paths.Lengths[i].Value<paths.Lengths[j].Value})
 sort.Slice(paths.Hourly,func(i,j int)bool{return paths.Hourly[i].Hour<paths.Hourly[j].Hour})
 out.Paths=&paths
 return out,nil
}

 // Across all receipt regions, one actual receipt contributes exactly once
 // to each hour. Individual series are bounded to the same top 100 as the
 // directory; the all-region totals independently include omitted regions.
func loadRegionTrafficOverview(ctx context.Context,tx *sql.Tx,since,until time.Time)(*regionTrafficOverview,error){
 out:=&regionTrafficOverview{Hourly:[]regionHourlyTraffic{},Regions:[]regionTrafficPoint{}}
 if err:=tx.QueryRowContext(ctx,`SELECT COUNT(DISTINCT packet_fingerprint),COUNT(DISTINCT observer_id),COUNT(DISTINCT region_code) FROM observer_observations WHERE received_at>=? AND received_at<=?`,since,until).Scan(&out.UniqueFrames,&out.Observers,&out.RegionGroups);err!=nil{return nil,err}
 rows,err:=tx.QueryContext(ctx,`SELECT DATE_FORMAT(received_at,'%Y-%m-%dT%H:00:00Z'),COUNT(*),COUNT(DISTINCT packet_fingerprint),COUNT(DISTINCT observer_id),COUNT(CASE WHEN rssi BETWEEN -180 AND 20 THEN rssi END),COUNT(CASE WHEN snr BETWEEN -80 AND 80 THEN snr END),AVG(CASE WHEN rssi BETWEEN -180 AND 20 THEN rssi END),AVG(CASE WHEN snr BETWEEN -80 AND 80 THEN snr END) FROM observer_observations WHERE received_at>=? AND received_at<=? GROUP BY 1 ORDER BY 1`,since,until)
 if err!=nil{return nil,err};defer rows.Close()
 for rows.Next(){var p regionHourlyTraffic;var rssi,snr sql.NullFloat64;if err=rows.Scan(&p.Hour,&p.Receipts,&p.UniqueFrames,&p.Observers,&p.RSSISamples,&p.SNRSamples,&rssi,&snr);err!=nil{return nil,err};p.AverageRSSI=sqlFloatOrNil(rssi);p.AverageSNR=sqlFloatOrNil(snr);out.Total+=p.Receipts;out.Hourly=append(out.Hourly,p)}
 if err=rows.Err();err!=nil{return nil,err};rows.Close()
 rows,err=tx.QueryContext(ctx,`SELECT d.region_key,DATE_FORMAT(o.received_at,'%Y-%m-%dT%H:00:00Z') AS hour_key,COUNT(*) FROM observer_observations o JOIN (SELECT MIN(region_code) AS region_key FROM observer_observations WHERE received_at>=? AND received_at<=? GROUP BY region_code ORDER BY COUNT(*) DESC,MIN(region_code) LIMIT 100) d ON d.region_key=o.region_code WHERE o.received_at>=? AND o.received_at<=? GROUP BY d.region_key,hour_key ORDER BY d.region_key,hour_key`,since,until,since,until)
 if err!=nil{return nil,err};defer rows.Close()
 for rows.Next(){var p regionTrafficPoint;if err=rows.Scan(&p.Region,&p.Hour,&p.Receipts);err!=nil{return nil,err};out.Regions=append(out.Regions,p)}
 return out,rows.Err()
}

 // Link each of the top 100 observer identities to actual stored region
 // choices. All totals precede limiting; region breakdowns have an explicit
 // sentinel, so selecting a region never implies the others were absent.
func loadObserverRankRegions(ctx context.Context,tx *sql.Tx,since,until time.Time)([]observerRankRegions,error){
 rows,err:=tx.QueryContext(ctx,`SELECT observer_key,region_key,receipts FROM (
 SELECT observer_key,region_key,receipts,ROW_NUMBER() OVER(PARTITION BY observer_key ORDER BY receipts DESC,region_key) AS region_rank FROM (
 SELECT d.observer_key,MIN(o.region_code) AS region_key,COUNT(*) AS receipts FROM observer_observations o JOIN (SELECT MIN(observer_id) AS observer_key FROM observer_observations WHERE received_at>=? AND received_at<=? GROUP BY observer_id ORDER BY COUNT(*) DESC,MIN(observer_id) LIMIT 100) d ON d.observer_key=o.observer_id WHERE o.received_at>=? AND o.received_at<=? GROUP BY d.observer_key,o.region_code
 ) AS grouped
 ) AS ranked WHERE region_rank<=21 ORDER BY observer_key,region_rank`,since,until,since,until)
 if err!=nil{return nil,err};defer rows.Close()
 result:=[]observerRankRegions{}
 for rows.Next(){var key string;var p observerRankRegion;if err=rows.Scan(&key,&p.Region,&p.Receipts);err!=nil{return nil,err}
  if len(result)==0||result[len(result)-1].ObserverID!=key{result=append(result,observerRankRegions{ObserverID:key,Regions:[]observerRankRegion{}})}
  group:=&result[len(result)-1];if len(group.Regions)==20{group.Truncated=true;continue};group.Regions=append(group.Regions,p)
 }
 return result,rows.Err()
}
