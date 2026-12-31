package main

import (
 "context"
 "database/sql"
 "encoding/hex"
 "encoding/json"
 "net/http"
 "regexp"
 "sort"
 "strconv"
 "strings"
 "time"
)

const routeSearchReceiptLimit=5000
const routeSearchResultLimit=100
var routeSearchRegion=regexp.MustCompile(`^[A-Za-z0-9_.:-]{1,32}$`)

type routeSearchRegionCount struct{
 Region string `json:"region"`
 Receipts int `json:"receipts"`
}
type routeSearchSpan struct{
 Path []string `json:"path"`
 Receipts int `json:"receipts"`
 Regions []routeSearchRegionCount `json:"regions"`
 LatestReceipt string `json:"latest_receipt"`
 LastSeen string `json:"last_seen"`
 regionCounts map[string]routeSearchRegionCount
}
type routeSearchResponse struct{
 Spans []routeSearchSpan `json:"spans"`
 ExaminedReceipts int `json:"examined_receipts"`
 InvalidCandidates int `json:"invalid_candidates"`
 ReceiptLimitReached bool `json:"receipt_limit_reached"`
 ResultLimitReached bool `json:"result_limit_reached"`
}

func validRouteSearchHash(s string)bool{
 if len(s)!=2&&len(s)!=4&&len(s)!=6{return false}
 _,err:=hex.DecodeString(s);return err==nil
}
// Only an ordered, contiguous, actually observed slice. Repeated endpoint
// hashes are not resolved identities. Choose the shortest slice, first on ties,
// per receipt to avoid multiplying one reception into many candidate routes.
func shortestObservedRouteSpan(path []string,from,to string)([]string,bool){
 if len(path)<2||len(path)*len(from)/2>64{return nil,false}
 for _,hop:=range path{if len(hop)!=len(from)||!validRouteSearchHash(hop)||hop!=strings.ToLower(hop){return nil,false}}
 start,end:=-1,-1
 lastFrom:=-1
 for i,hop:=range path{
  if hop==to&&lastFrom>=0&&(start<0||i-lastFrom<end-start){start,end=lastFrom,i}
  if hop==from{lastFrom=i}
 }
 if start<0{return nil,true}
 return append([]string(nil),path[start:end+1]...),true
}
func (s *server) observerRouteSearch(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",403);return}
 q:=r.URL.Query()
 from,to:=strings.ToLower(q.Get("from")),strings.ToLower(q.Get("to"))
 hours,err:=observerSummaryHours(q.Get("hours"))
 if err!=nil||!validRouteSearchHash(from)||!validRouteSearchHash(to)||len(from)!=len(to)||(q.Get("shared_only")!=""&&q.Get("shared_only")!="1"){
  http.Error(w,"Zwei Pfadhashes gleicher Breite (1–3 Byte) und gültiger Zeitraum erforderlich",400);return
 }
 var regions []string
 if raw:=q.Get("regions");raw!=""{
  seen:=map[string]bool{}
  for _,region:=range strings.Split(raw,","){
   region=strings.TrimSpace(region);key:=strings.ToLower(region)
   if !routeSearchRegion.MatchString(region)||seen[key]||len(regions)>=10{http.Error(w,"Höchstens zehn unterschiedliche Empfangsregionen erlaubt",400);return}
   seen[key]=true;regions=append(regions,region)
  }
 }
 ctx,cancel:=context.WithTimeout(r.Context(),6*time.Second);defer cancel()
 out,err:=loadObserverRouteSearch(ctx,s.adminDB(),from,to,hours,regions,q.Get("shared_only")=="1")
 if err!=nil{http.Error(w,"Pfadsuche nicht verfügbar",503);return}
 writeJSON(w,out)
}
func loadObserverRouteSearch(ctx context.Context,db *sql.DB,from,to string,hours int,regions []string,sharedOnly bool)(routeSearchResponse,error){
 out:=routeSearchResponse{Spans:[]routeSearchSpan{}}
 // SQL restricts both hash values, width, time and region before the bounded
 // scan. An exact array order is checked in Go; JSON_SEARCH is not order proof.
 query:=`SELECT id,region_code,received_at,path_hashes FROM observer_observations
 WHERE received_at>=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL ? HOUR) AND hash_size=?
 AND packet_type<>9 AND trace_tag IS NULL AND JSON_LENGTH(path_hashes)>1 AND JSON_SEARCH(path_hashes,'one',?) IS NOT NULL AND JSON_SEARCH(path_hashes,'one',?) IS NOT NULL`
 args:=[]any{hours,len(from)/2,from,to}
 if len(regions)>0{
  query+=" AND region_code IN ("+strings.TrimSuffix(strings.Repeat("?,",len(regions)),",")+")"
  for _,region:=range regions{args=append(args,region)}
 }
 query+=" ORDER BY received_at DESC,id DESC LIMIT 5001"
 rows,err:=db.QueryContext(ctx,query,args...)
 if err!=nil{return out,err};defer rows.Close()
 spans:=map[string]*routeSearchSpan{}
 for rows.Next(){
  var id uint64
  var region string
  var received time.Time
  var raw []byte
  if err=rows.Scan(&id,&region,&received,&raw);err!=nil{return out,err}
  if out.ExaminedReceipts==routeSearchReceiptLimit{out.ReceiptLimitReached=true;break}
  out.ExaminedReceipts++
  var path []string
  if json.Unmarshal(raw,&path)!=nil{out.InvalidCandidates++;continue}
  span,valid:=shortestObservedRouteSpan(path,from,to)
  if !valid{out.InvalidCandidates++;continue}
  if len(span)<2{continue}
  key:=strings.Join(span,">")
  group:=spans[key]
  if group==nil{
   group=&routeSearchSpan{Path:span,LatestReceipt:strconv.FormatUint(id,10),LastSeen:received.UTC().Format(time.RFC3339Nano),regionCounts:map[string]routeSearchRegionCount{}}
   spans[key]=group
  }
  group.Receipts++
  regionKey:=strings.ToLower(region)
  count:=group.regionCounts[regionKey]
  if count.Receipts==0{count.Region=region}
  count.Receipts++
  group.regionCounts[regionKey]=count
 }
 if err=rows.Err();err!=nil{return out,err}
 for _,span:=range spans{
  distinctNonempty:=0
  for key,count:=range span.regionCounts{
   if strings.TrimSpace(key)!=""{distinctNonempty++}
   span.Regions=append(span.Regions,count)
  }
  if sharedOnly&&distinctNonempty<2{continue}
  sort.Slice(span.Regions,func(i,j int)bool{return span.Regions[i].Region<span.Regions[j].Region})
  span.regionCounts=nil
  out.Spans=append(out.Spans,*span)
 }
 sort.Slice(out.Spans,func(i,j int)bool{
  a,b:=out.Spans[i],out.Spans[j]
  if len(a.Path)!=len(b.Path){return len(a.Path)<len(b.Path)}
  if a.Receipts!=b.Receipts{return a.Receipts>b.Receipts}
  return strings.Join(a.Path,">")<strings.Join(b.Path,">")
 })
 if len(out.Spans)>routeSearchResultLimit{out.ResultLimitReached=true;out.Spans=out.Spans[:routeSearchResultLimit]}
 return out,nil
}
