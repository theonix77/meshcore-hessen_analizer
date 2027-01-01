package main
import (
 "testing"
 "time"
 "crypto/sha256"
 "net/http/httptest"
)
func TestObserverRegionDirectoryUsesExactRegionAndVerifiedNodes(t *testing.T){
 db,s:=fixture(t)
 now:=time.Now().UTC().Add(-time.Minute)
 suffix,_:=randomHex(4);a,b:="REG-A-"+suffix,"REG-B-"+suffix
 node:=sha256.Sum256([]byte("node-"+suffix))
 for i,x:=range []struct{region,observer string;verified bool}{{a,"region-obs-A",true},{a,"region-obs-B",false},{b,"region-obs-C",true}}{
  fp:=sha256.Sum256([]byte(x.region+x.observer))
  _,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,advert_node_hash,advert_verified,raw_bytes,rssi,snr) VALUES(?,?,?,?,?,?,?,15,-90,3.75)`,x.observer,x.region,"internal",now.Add(time.Duration(i)*time.Second),fp[:],node[:],x.verified)
  if err!=nil{t.Fatal(err)}
 }
 out,err:=loadObserverRegionDirectory(t.Context(),db.db,1,&a)
 if err!=nil{t.Fatal(err)}
 if len(out.Regions)!=1||out.Regions[0].Key!=a||out.Regions[0].Receipts!=2||out.Regions[0].Observers!=2||out.Regions[0].VerifiedNodes!=1||len(out.Observers)!=2||len(out.Nodes)!=1||out.Nodes[0].Receipts!=1||out.Nodes[0].ReceiptID==""{t.Fatalf("incorrect region aggregation: %+v",out)}
 if out.RSSI==nil||out.SNR==nil||out.RSSI.Samples!=2||out.SNR.Samples!=2||len(out.SNR.Buckets)!=1||out.SNR.Buckets[0].Lower!=0||out.SNR.Buckets[0].Upper!=5||len(out.Hourly)==0{t.Fatalf("missing regional distribution: %+v",out)}
 directory,err:=loadObserverRegionDirectory(t.Context(),db.db,1,nil)
 if err!=nil{t.Fatal(err)}
 found:=0;for _,r:=range directory.Regions{if r.Key==a||r.Key==b{found++}}
 if found!=2||len(directory.Nodes)!=0||len(directory.Observers)!=0{t.Fatalf("directory must list independent region groups: %+v",directory)}
 for _,x:=range []struct{role,url string;status int}{{"auditor","/api/admin/observer/region-directory",403},{"admin","/api/admin/observer/region-directory?region=bad%20value",400},{"admin","/api/admin/observer/region-directory?region=A&region=B",400},{"admin","/api/admin/observer/region-directory?hours=1",200}}{
  w:=httptest.NewRecorder();s.observerRegionDirectory(w,httptest.NewRequest("GET",x.url,nil),adminSession{role:x.role})
  if w.Code!=x.status{t.Fatalf("%s: %d != %d",x.url,w.Code,x.status)}
 }
}
