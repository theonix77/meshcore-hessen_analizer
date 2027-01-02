package main
import(
 "crypto/sha256"
 "encoding/hex"
 "net/http/httptest"
 "testing"
 "time"
)
func TestObserverAdvertiserRankingSortBeforeLimit(t *testing.T){
 db,s:=fixture(t);suffix,_:=randomHex(4);now:=time.Now().UTC().Add(-time.Minute)
 a:=sha256.Sum256([]byte("advertiser-a-"+suffix));b:=sha256.Sum256([]byte("advertiser-b-"+suffix));c:=sha256.Sum256([]byte("advertiser-unverified-"+suffix))
 for i,x:=range []struct{id [32]byte;route int;count int;verified bool}{{a,0,25,true},{a,2,1,true},{b,1,1,true},{b,3,26,true},{c,1,30,false}}{
  for j:=0;j<x.count;j++{fp:=sha256.Sum256([]byte(suffix+string(rune(i))+string(rune(j))));_,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,advert_node_hash,advert_verified,route_type,raw_bytes) VALUES('ranking-obs','HE','internal',?,?,?,?,?,15)`,now,fp[:],x.id[:],x.verified,x.route);if err!=nil{t.Fatal(err)}}
 }
 for i:=0;i<22;i++{id:=sha256.Sum256([]byte(suffix+"other"+string(rune(i))));fp:=sha256.Sum256([]byte(suffix+"fp"+string(rune(i))));_,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,advert_node_hash,advert_verified,route_type,raw_bytes) VALUES('ranking-obs','HE','internal',?,?,?,TRUE,1,15)`,now,fp[:],id[:]);if err!=nil{t.Fatal(err)}}
 for _,order:=range []string{"flood","direct","total"}{out,err:=loadObserverAdvertisers(t.Context(),db.db,1,order,nil);if err!=nil{t.Fatal(err)};want:=a;if order=="direct"||order=="total"{want=b};if len(out.Rows)==0||out.Rows[0].ID!=hex.EncodeToString(want[:]){t.Fatalf("incorrect %s ranking %+v",order,out)};if order=="flood"&&(!out.Truncated||len(out.Rows)!=20||out.Rows[0].Flood!=25||out.Rows[0].Direct!=1){t.Fatalf("invalid top 20 %+v",out)};for _,p:=range out.Rows{if p.ID==hex.EncodeToString(c[:]){t.Fatal("unverified node ranked")}}}
 region:="HE";filtered,err:=loadObserverAdvertisers(t.Context(),db.db,1,"flood",&region);if err!=nil||len(filtered.Rows)==0||filtered.Region==nil||*filtered.Region!="HE"{t.Fatalf("invalid filtered ranking: %+v %v",filtered,err)}
 for _,x:=range []struct{role,url string;status int}{{"auditor","/api/admin/observer/advertisers",403},{"admin","/api/admin/observer/advertisers?sort=bad",400},{"admin","/api/admin/observer/advertisers?sort=direct&sort=flood",400},{"admin","/api/admin/observer/advertisers?hours=1&sort=direct",200}}{w:=httptest.NewRecorder();s.observerAdvertisers(w,httptest.NewRequest("GET",x.url,nil),adminSession{role:x.role});if w.Code!=x.status{t.Fatalf("%s: %d != %d",x.url,w.Code,x.status)}}
}
