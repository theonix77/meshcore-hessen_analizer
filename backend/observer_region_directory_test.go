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
 for i,x:=range []struct{region,observer string;verified bool}{{a,"region-obs-A",true},{a,"region-obs-B",false},{b,"region-obs-A",true}}{
  fp:=sha256.Sum256([]byte(x.region+x.observer))
  _,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,advert_node_hash,advert_verified,raw_bytes,rssi,snr) VALUES(?,?,?,?,?,?,?,15,-90,3.75)`,x.observer,x.region,"internal",now.Add(time.Duration(i)*time.Second),fp[:],node[:],x.verified)
  if err!=nil{t.Fatal(err)}
 }
 out,err:=loadObserverRegionDirectory(t.Context(),db.db,1,&a)
 if err!=nil{t.Fatal(err)}
 if len(out.Regions)!=1||out.Regions[0].Key!=a||out.Regions[0].Receipts!=2||out.Regions[0].Observers!=2||out.Regions[0].VerifiedNodes!=1||len(out.Observers)!=2||len(out.Nodes)!=1||len(out.NodeRoles)!=1||out.NodeRoles[0].Nodes!=1||out.Nodes[0].Receipts!=1||out.Nodes[0].ReceiptID==""{t.Fatalf("incorrect region aggregation: %+v",out)}
 if out.RSSI==nil||out.SNR==nil||out.RSSI.Samples!=2||out.SNR.Samples!=2||len(out.SNR.Buckets)!=1||out.SNR.Buckets[0].Lower!=0||out.SNR.Buckets[0].Upper!=5||len(out.Hourly)==0{t.Fatalf("missing regional distribution: %+v",out)}
 directory,err:=loadObserverRegionDirectory(t.Context(),db.db,1,nil)
 if err!=nil{t.Fatal(err)}
 found:=0;for _,r:=range directory.Regions{if r.Key==a||r.Key==b{found++}}
 if found!=2||len(directory.Nodes)!=0||len(directory.Observers)==0||directory.Traffic==nil{t.Fatalf("directory must list independent region groups: %+v",directory)}
 var linked bool;for _,g:=range directory.ObserverRegions{if g.ObserverID=="region-obs-A"{var foundA,foundB bool;for _,p:=range g.Regions{if p.Region==a&&p.Receipts==1{foundA=true};if p.Region==b&&p.Receipts==1{foundB=true}};linked=foundA&&foundB}}
 if !linked{t.Fatalf("missing exact observer region choices: %+v",directory.ObserverRegions)}
 var aCount,bCount int64
 for _,p:=range directory.Traffic.Regions{if p.Region==a{aCount+=p.Receipts};if p.Region==b{bCount+=p.Receipts}}
 if aCount!=2||bCount!=1||directory.Traffic.Total<3||directory.Traffic.UniqueFrames<3||directory.Traffic.Observers<2||directory.Traffic.RegionGroups<2||directory.RSSI==nil||directory.SNR==nil{t.Fatalf("incorrect regional traffic: %+v",directory.Traffic)}
 for _,x:=range []struct{role,url string;status int}{{"auditor","/api/admin/observer/region-directory",403},{"admin","/api/admin/observer/region-directory?region=bad%20value",400},{"admin","/api/admin/observer/region-directory?region=A&region=B",400},{"admin","/api/admin/observer/region-directory?hours=1",200}}{
  w:=httptest.NewRecorder();s.observerRegionDirectory(w,httptest.NewRequest("GET",x.url,nil),adminSession{role:x.role})
  if w.Code!=x.status{t.Fatalf("%s: %d != %d",x.url,w.Code,x.status)}
 }
}

func TestRegionPathDistributionSeparatesTraceEmptyAndUnknown(t *testing.T){
 db,_:=fixture(t);region:="PATH-DIST-"+t.Name()[0:4]
 cases:=[]struct{packetType int;version any;width int;hops int;tag any;path string}{
  {5,0,2,2,nil,`["aabb","ccdd"]`},
  {5,0,1,0,nil,`[]`},
  {9,0,1,2,77,`["aa","bb"]`},
  {5,0,2,2,nil,`["aabb"]`},
  {5,1,1,1,nil,`["aa"]`},
 }
 for i,c:=range cases{
  fp:=sha256.Sum256([]byte(t.Name()+string(rune('a'+i))))
  _,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,packet_version,route_type,hash_size,hop_count,trace_tag,path_hashes,raw_bytes) VALUES('path-distribution',?,'internal',UTC_TIMESTAMP(6),?,?,?,1,?,?,?,?,20)`,region,fp[:],c.packetType,c.version,c.width,c.hops,c.tag,c.path)
  if err!=nil{t.Fatal(err)}
 }
 result,err:=loadObserverRegionDirectory(t.Context(),db.db,1,&region)
 if err!=nil{t.Fatal(err)}
 x:=result.Paths
 if x==nil||x.Hashed!=1||x.Empty!=1||x.Trace!=1||x.Unclassified!=2||len(x.Widths)!=1||x.Widths[0].Value!=2||len(x.Lengths)!=2||x.Lengths[0].Value!=0||x.Lengths[1].Value!=2{t.Fatalf("incorrect path categories %+v",x)}
 var multi int64;for _,p:=range x.Hourly{multi+=p.MultiByte};if multi!=1{t.Fatalf("wrong multi-byte trend %+v",x.Hourly)}
}

func TestRegionNodeRolesUseLatestVerifiedReceipt(t *testing.T){
 db,_:=fixture(t);suffix,_:=randomHex(4);region:="ROLES-"+suffix
 node:=sha256.Sum256([]byte("roles-node-"+suffix));other:=sha256.Sum256([]byte("roles-other-"+suffix))
 now:=time.Now().UTC().Add(-5*time.Minute)
 for i,c:=range []struct{id [32]byte;role any;verified bool}{{node,1,true},{node,2,true},{node,4,false},{other,nil,true}}{
  fp:=sha256.Sum256([]byte(suffix+string(rune('a'+i))));_,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,advert_node_hash,advert_verified,advert_role,raw_bytes,rssi,snr) VALUES('role-test',?,'internal',?,?,?,?,?,15,0,0)`,region,now.Add(time.Duration(i)*time.Second),fp[:],c.id[:],c.verified,c.role);if err!=nil{t.Fatal(err)}
 }
 out,err:=loadObserverRegionDirectory(t.Context(),db.db,1,&region);if err!=nil{t.Fatal(err)}
 if len(out.NodeRoles)!=2||out.NodeRoles[0].Role!=2||out.NodeRoles[0].Nodes!=1||out.NodeRoles[1].Role!=255||out.NodeRoles[1].Nodes!=1{t.Fatalf("incorrect latest role distribution: %+v",out.NodeRoles)}
 var samples int64;for _,p:=range out.Hourly{samples+=p.RSSISamples;if p.AverageRSSI==nil||*p.AverageRSSI!=0{t.Fatalf("zero reading not preserved: %+v",p)}}
 if samples!=4||out.RSSI==nil||out.RSSI.Samples!=4{t.Fatalf("wrong signal count: %+v",out)}
}
