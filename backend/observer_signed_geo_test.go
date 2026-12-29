package main
import (
 "context"
 "crypto/sha256"
 "encoding/hex"
 "strings"
 "testing"
 "time"
)
func TestSignedGeoExactIdentityOnly(t *testing.T){
 id:=strings.Repeat("12",32);got,ok:=observerIDPublicHash(id)
 raw,_:=hex.DecodeString(id);want:=sha256.Sum256(raw)
 if !ok||hex.EncodeToString(got)!=hex.EncodeToString(want[:]){t.Fatal("identity mismatch")}
 for _,bad:=range []string{"12","HE-A",strings.Repeat("g",64),strings.Repeat("a",63)}{if _,ok:=observerIDPublicHash(bad);ok{t.Fatalf("invalid key %q",bad)}}
}
func TestSignedGeoVerifiedLatestNoFallback(t *testing.T){
 db,_:=fixture(t);now:=time.Now().UTC().Truncate(time.Second)
 suffix,_:=randomHex(32);node,_:=observerIDPublicHash(suffix)
 add:=func(when time.Time,verified bool,lat,lon any){
  t.Helper();fp:=sha256.Sum256([]byte(suffix+when.String()))
  _,e:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_verified,advert_timestamp,advert_lat,advert_lon) VALUES('signed-geo-fixture','HE','internal',?,?,4,101,?,?,?,?,?)`,when,fp[:],node,verified,when.Unix(),lat,lon)
  if e!=nil{t.Fatal(e)}
 }
 t.Cleanup(func(){_,_=db.db.Exec("DELETE FROM observer_observations WHERE advert_node_hash=?",node)})
 add(now.Add(-time.Hour),true,50.5,8.5);add(now.Add(-30*time.Minute),false,10,20)
 rows,e:=loadSignedObserverLocations(context.Background(),db.db,now,map[string]bool{suffix:true,"HE-A":true})
 if e!=nil||len(rows)!=1||*rows[0].Lat!=50.5||rows[0].ObserverID!=suffix{t.Fatalf("rows %+v %v",rows,e)}
 add(now.Add(-10*time.Minute),true,nil,nil)
 rows,e=loadSignedObserverLocations(context.Background(),db.db,now,map[string]bool{suffix:true})
 if e!=nil||len(rows)!=0{t.Fatalf("fallback to old position %+v %v",rows,e)}
 rows,e=loadSignedObserverLocations(context.Background(),db.db,now,map[string]bool{"HE-A":true})
 if e!=nil||len(rows)!=0{t.Fatal("alias incorrectly mapped")}
}
