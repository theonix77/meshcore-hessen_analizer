package main

import (
 "context"
 "database/sql"
 "encoding/hex"
 "net/http"
 "strconv"
 "strings"
 "time"
)

// A search for public routing-token candidates only. The existing receipt
// resolver verifies each selected anchor against the full historical ADVERT
// catalog. No path match is itself a forwarding or identity claim.
type observerScopeCandidatesResult struct {
 NodeID string `json:"node_id"`
 WindowHours int `json:"window_hours"`
 IDs []string `json:"ids"`
 Truncated bool `json:"truncated"`
 Evidence string `json:"evidence"`
}

func (s *server) observerScopeCandidates(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",http.StatusForbidden);return}
 q:=r.URL.Query()
 node:=q.Get("id")
 hours,e:=strconv.Atoi(q.Get("hours"))
 if !publicNodeIDPattern.MatchString(node)||e!=nil||(hours!=1&&hours!=6&&hours!=24&&hours!=168){
  http.Error(w,"Ungültige Knotenkennung oder Zeitfenster",http.StatusBadRequest);return
 }
 limit,e:=strconv.Atoi(q.Get("limit"))
 if e!=nil||limit<1||limit>20{http.Error(w,"Ungültige Beleggrenze",http.StatusBadRequest);return}
 declared,e:=time.Parse(time.RFC3339Nano,q.Get("declared_at"))
 now:=time.Now().UTC()
 if e!=nil||declared.After(now){http.Error(w,"Ungültige Deklarationszeit",http.StatusBadRequest);return}
 ctx,cancel:=context.WithTimeout(r.Context(),6*time.Second);defer cancel()
 out,e:=loadObserverScopeCandidates(ctx,s.adminDB(),node,hours,limit,declared,now)
 if e!=nil{http.Error(w,"Scope-Kandidaten derzeit nicht verfügbar",http.StatusServiceUnavailable);return}
 writeJSON(w,out)
}

func loadObserverScopeCandidates(ctx context.Context,db *sql.DB,node string,hours,limit int,declared,now time.Time)(observerScopeCandidatesResult,error){
 out:=observerScopeCandidatesResult{NodeID:node,WindowHours:hours,IDs:[]string{},
  Evidence:"Begrenzte Flood-Pfadtokens zu einem signaturgeprüften Repeater-ADVERT-Präfix; noch keine eindeutige historische Zuordnung oder Weiterleitungsbestätigung."}
 decoded,e:=hex.DecodeString(node)
 if e!=nil||len(decoded)!=32||limit<1||limit>20||hours<1||hours>168{return out,sql.ErrNoRows}
 var prefix string
 e=db.QueryRowContext(ctx,`SELECT LOWER(HEX(advert_prefix)) FROM observer_observations
 WHERE advert_node_hash=? AND advert_verified=TRUE AND advert_role=2 AND advert_prefix IS NOT NULL
 AND OCTET_LENGTH(advert_prefix) BETWEEN 1 AND 3 AND received_at BETWEEN ? AND ?
 ORDER BY OCTET_LENGTH(advert_prefix) DESC,received_at DESC,id DESC LIMIT 1`,decoded,now.Add(-30*24*time.Hour),now).Scan(&prefix)
 if e==sql.ErrNoRows{return out,nil}
 if e!=nil{return out,e}
 if !verifiedPathPrefixMatch(prefix,prefix){return out,nil}
 since:=now.Add(-time.Duration(hours)*time.Hour)
 if declared.After(since){since=declared}
 args:=[]any{since,now}
 predicates:=[]string{}
 for n:=2;n<=len(prefix);n+=2{
  predicates=append(predicates,"JSON_SEARCH(path_hashes,'one',?) IS NOT NULL")
  args=append(args,prefix[:n])
 }
 args=append(args,limit+1)
 // TRACE payload hashes replace the routing header path in persistent records.
 // Exclude them; scope attribution must use ordinary Flood routing metadata.
 rows,e:=db.QueryContext(ctx,`SELECT id FROM observer_observations WHERE received_at BETWEEN ? AND ?
 AND packet_version=0 AND packet_type IS NOT NULL AND packet_type<>9 AND route_type IN (0,1)
 AND path_hashes IS NOT NULL AND (`+strings.Join(predicates," OR ")+`) ORDER BY received_at DESC,id DESC LIMIT ?`,args...)
 if e!=nil{return out,e}
 defer rows.Close()
 for rows.Next(){
  var id uint64
  if e=rows.Scan(&id);e!=nil{return out,e}
  if len(out.IDs)>=limit{out.Truncated=true;continue}
  out.IDs=append(out.IDs,strconv.FormatUint(id,10))
 }
 return out,rows.Err()
}
