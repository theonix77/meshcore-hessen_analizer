package main

import (
 "context"
 "database/sql"
 "net/http"
 "strconv"
 "strings"
 "time"
)

// Rank only received, verified public ADVERT identities. This is not a
// sender activity estimate: one frame may have multiple observer receipts.
type observerAdvertiser struct{
 ID string `json:"id"`
 Name string `json:"name,omitempty"`
 Role uint8 `json:"role"`
 Flood int64 `json:"flood"`
 Direct int64 `json:"direct"`
 Observers int64 `json:"observers"`
 Regions int64 `json:"regions"`
}
type observerAdvertiserRanking struct{
 Source string `json:"source"`
 Hours int `json:"hours"`
 Sort string `json:"sort"`
 Region *string `json:"region,omitempty"`
 Since string `json:"since"`
 Until string `json:"until"`
 Rows []observerAdvertiser `json:"rows"`
 Truncated bool `json:"truncated"`
}
func (s *server) observerAdvertisers(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",403);return}
 q:=r.URL.Query()
 for key,v:=range q{if (key!="hours"&&key!="sort"&&key!="region")||len(v)!=1{http.Error(w,"Ungültige Ranglistenabfrage",400);return}}
 hours,err:=strconv.Atoi(q.Get("hours"));if q.Get("hours")==""{hours=24;err=nil}
 if err!=nil||hours<1||hours>720{http.Error(w,"Ungültiger Zeitraum",400);return}
 order:=q.Get("sort");if order==""{order="flood"}
 if order!="flood"&&order!="direct"&&order!="total"{http.Error(w,"Ungültige Sortierung",400);return}
 var region *string;if q.Has("region"){v:=q.Get("region");if v!=""&&!routeSearchRegion.MatchString(v){http.Error(w,"Ungültige Empfangsregion",400);return};region=&v}
 ctx,cancel:=context.WithTimeout(r.Context(),6*time.Second);defer cancel()
 result,err:=loadObserverAdvertisers(ctx,s.adminDB(),hours,order,region)
 if err!=nil{http.Error(w,"ADVERT-Rangliste nicht verfügbar",503);return}
 w.Header().Set("Cache-Control","no-store");writeJSON(w,result)
}
func loadObserverAdvertisers(ctx context.Context,db *sql.DB,hours int,order string,region *string)(observerAdvertiserRanking,error){
 until:=time.Now().UTC();since:=until.Add(-time.Duration(hours)*time.Hour)
 out:=observerAdvertiserRanking{Source:"admin_observer_metadata",Hours:hours,Sort:order,Region:region,Since:since.Format(time.RFC3339Nano),Until:until.Format(time.RFC3339Nano),Rows:[]observerAdvertiser{}}
 // SQL sort expression comes solely from a three-value allowlist.
 expr:="flood_count";if order=="direct"{expr="direct_count"}else if order=="total"{expr="total_count"}
 where:="";args:=[]any{since,until,since,until,since,until};if region!=nil{where=" AND region_code=?";args=append(args,*region)}
 query:=`SELECT LOWER(HEX(g.node_hash)),(SELECT x.advert_name FROM observer_observations x WHERE x.advert_node_hash=g.node_hash AND x.advert_verified=TRUE AND x.advert_name IS NOT NULL AND x.received_at>=? AND x.received_at<=? ORDER BY x.received_at DESC,x.id DESC LIMIT 1),COALESCE((SELECT x.advert_role FROM observer_observations x WHERE x.advert_node_hash=g.node_hash AND x.advert_verified=TRUE AND x.advert_role BETWEEN 0 AND 255 AND x.received_at>=? AND x.received_at<=? ORDER BY x.received_at DESC,x.id DESC LIMIT 1),255),
 g.flood_count,g.direct_count,g.observer_count,g.region_count FROM (
 SELECT advert_node_hash AS node_hash,SUM(CASE WHEN route_type IN(0,1) THEN 1 ELSE 0 END) AS flood_count,SUM(CASE WHEN route_type IN(2,3) THEN 1 ELSE 0 END) AS direct_count,COUNT(*) AS total_count,COUNT(DISTINCT observer_id) AS observer_count,COUNT(DISTINCT NULLIF(region_code,'')) AS region_count FROM observer_observations
 WHERE received_at>=? AND received_at<=? AND advert_verified=TRUE AND OCTET_LENGTH(advert_node_hash)=32 AND route_type IN(0,1,2,3)`+where+`
 GROUP BY advert_node_hash HAVING `+expr+`>0 ORDER BY `+expr+` DESC,node_hash LIMIT 21) g ORDER BY g.`+expr+` DESC,g.node_hash`
 rows,err:=db.QueryContext(ctx,query,args...)
 if err!=nil{return out,err};defer rows.Close()
 for rows.Next(){var row observerAdvertiser;var name sql.NullString;if err=rows.Scan(&row.ID,&name,&row.Role,&row.Flood,&row.Direct,&row.Observers,&row.Regions);err!=nil{return out,err};if len(out.Rows)==20{out.Truncated=true;break};row.Name=strings.TrimSpace(name.String);out.Rows=append(out.Rows,row)}
 return out,rows.Err()
}
