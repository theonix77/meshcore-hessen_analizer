package main

import (
 "context"
 "database/sql"
 "net/http"
 "strconv"
 "strings"
 "time"
 "unicode"
 "unicode/utf8"
)

const observerDirectoryLimit=25
type observerDirectoryHit struct{
 ID string `json:"id"`
 Name string `json:"name,omitempty"`
 Region string `json:"region"`
 LastSeen string `json:"last_seen"`
 MatchingBelege int64 `json:"matching_receipts"`
}
type observerDirectoryResult struct{
 Kind string `json:"kind"`
 Hits []observerDirectoryHit `json:"hits"`
 Truncated bool `json:"truncated"`
}

// Only public, already persisted metadata. The independent catalogue groups
// signed ADVERT identities or observer names, not distinct RF transmissions.
// A name/region displayed is from the newest matching receipt, not a current
// identity, location or online claim. No private payload or raw public key.
func (s *server) observerDirectorySearch(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",403);return}
 q:=r.URL.Query()
 kind,term:=q.Get("kind"),strings.TrimSpace(q.Get("search"))
 hours,err:=strconv.Atoi(q.Get("hours"))
 if err!=nil||hours<1||hours>720||term==""||len(term)>64||!utf8.ValidString(term)||strings.IndexFunc(term,unicode.IsControl)>=0||(kind!="node"&&kind!="observer"){
  http.Error(w,"Ungültige Verzeichnissuche",400);return
 }
 ctx,cancel:=context.WithTimeout(r.Context(),6*time.Second);defer cancel()
 out,err:=loadObserverDirectorySearch(ctx,s.adminDB(),kind,strings.ToLower(term),hours)
 if err!=nil{http.Error(w,"Verzeichnissuche nicht verfügbar",503);return}
 writeJSON(w,out)
}
func loadObserverDirectorySearch(ctx context.Context,db *sql.DB,kind,term string,hours int)(observerDirectoryResult,error){
 out:=observerDirectoryResult{Kind:kind,Hits:[]observerDirectoryHit{}}
 // Use the full binary pseudonym for grouping and exact detail targets.
 // Search only the real routing prefix bytes, never the pseudonym as a prefix
 // of the public key. The latest matching signed receipt supplies its label.
 query:=`SELECT target,name,region_code,received_at,matching FROM (
 SELECT LOWER(HEX(advert_node_hash)) AS target,COALESCE(advert_name,'') AS name,region_code,received_at,
 COUNT(*) OVER(PARTITION BY advert_node_hash) AS matching,
 ROW_NUMBER() OVER(PARTITION BY advert_node_hash ORDER BY received_at DESC,id DESC) AS rn
 FROM observer_observations WHERE received_at>=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL ? HOUR)
 AND advert_verified=TRUE AND advert_node_hash IS NOT NULL AND
 (LOCATE(?,LOWER(HEX(advert_node_hash)))=1 OR LOCATE(?,LOWER(COALESCE(advert_name,'')))>0 OR LOCATE(?,LOWER(region_code))>0 OR LOCATE(?,LOWER(HEX(advert_prefix)))=1)
 ) AS directory WHERE rn=1 ORDER BY received_at DESC,target LIMIT 26`
 args:=[]any{hours,term,term,term,term}
 if kind=="observer"{
  // Group by the same SQL identity semantics as the existing observer detail.
  // Distinct receipts from different regions or source IDs do not duplicate
  // a station. Region is the newest matching receipt, not the station location.
  query=`SELECT target,name,region_code,received_at,matching FROM (
  SELECT observer_id AS target,'' AS name,region_code,received_at,
  COUNT(*) OVER(PARTITION BY observer_id) AS matching,
  ROW_NUMBER() OVER(PARTITION BY observer_id ORDER BY received_at DESC,id DESC) AS rn
  FROM observer_observations WHERE received_at>=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL ? HOUR)
  AND (LOCATE(?,LOWER(observer_id))>0 OR LOCATE(?,LOWER(region_code))>0)
  ) AS directory WHERE rn=1 ORDER BY received_at DESC,target LIMIT 26`
  args=[]any{hours,term,term}
 }
 rows,err:=db.QueryContext(ctx,query,args...)
 if err!=nil{return out,err};defer rows.Close()
 for rows.Next(){
  var hit observerDirectoryHit
  var at time.Time
  if err=rows.Scan(&hit.ID,&hit.Name,&hit.Region,&at,&hit.MatchingBelege);err!=nil{return out,err}
  if len(out.Hits)==observerDirectoryLimit{out.Truncated=true;break}
  hit.LastSeen=at.UTC().Format(time.RFC3339Nano)
  out.Hits=append(out.Hits,hit)
 }
 return out,rows.Err()
}
