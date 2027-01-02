package main

import (
 "crypto/sha256"
 "strconv"
 "testing"
 "time"
)

func TestObserverTraceParametersAreBounded(t *testing.T){
 tag,hours,before,err:=observerTraceParameters(map[string][]string{"tag":{"4294967295"},"hours":{"24"},"before":{"99"}})
 if err!=nil||tag!=4294967295||hours!=24||before!=99{t.Fatalf("valid params rejected: %d %d %d %v",tag,hours,before,err)}
 for _,values:=range []map[string][]string{
  {},{"tag":{"-1"}},{"tag":{"4294967296"}},{"tag":{"1"},"hours":{"2"}},{"tag":{"1"},"before":{"0"}},{"tag":{"1"},"before":{"x"}},
 }{
  if _,_,_,err:=observerTraceParameters(values);err==nil{t.Fatalf("unsafe params accepted: %#v",values)}
 }
}

func TestObserverTraceDetailPaginatesStoredEvidence(t *testing.T){
 db,_:=fixture(t)
 at:=time.Now().UTC().Add(-time.Minute)
 fp:=sha256.Sum256([]byte("trace-detail"))
 var fiftieth string
 for i:=0;i<52;i++{
  result,err:=db.db.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,hash_size,hop_count,trace_tag,path_hashes,rssi,snr,raw_bytes)
   VALUES(?,?,?,?,?,2,1,2,2,77,'["aa","bb"]',-90,7,20)`,
   "trace-observer-"+strconv.Itoa(i%2),"HE","meshcore/HE/test/packets",at.Add(time.Duration(i)*time.Millisecond),fp[:])
  if err!=nil{t.Fatal(err)}
  id,err:=result.LastInsertId();if err!=nil{t.Fatal(err)}
  if i==2{fiftieth=strconv.FormatInt(id,10)}
 }
 first,err:=loadObserverTraceDetail(t.Context(),db.db,77,1,0)
 if err!=nil{t.Fatal(err)}
 if !first.Truncated||len(first.Receipts)!=50||first.NextBefore!=fiftieth{t.Fatalf("first page boundary wrong: %+v",first)}
 cursor,parseErr:=strconv.ParseUint(first.NextBefore,10,64);if parseErr!=nil{t.Fatal(parseErr)}
 second,err:=loadObserverTraceDetail(t.Context(),db.db,77,1,cursor)
 if err!=nil{t.Fatal(err)}
 if second.Truncated||len(second.Receipts)!=2{t.Fatalf("second page wrong: %+v",second)}
 for _,row:=range first.Receipts{if row.ObserverID==""||row.Fingerprint==""||len(row.PathHashes)!=2{t.Fatalf("incomplete receipt: %+v",row)}}
}


func TestObserverTraceForwardedSNRsThroughIngest(t *testing.T){
 db,_:=fixture(t)
 manager:=newIntegrationManager(db.db)
 // Direct TRACE: two bytes of SNR (-2 and 3.75 dB), full requested
 // route aa,bb; receiver SNR is independently supplied by the observer.
 input:=[]byte(`{"raw":"2602f80f785634120000000000aabb","rssi":-91,"snr":7}`)
 if err:=manager.ingestObservation(t.Context(),"meshcore/HE/trace-fixture/packets",input,"trace-fixture","meshcore/+/trace-fixture/packets");err!=nil{t.Fatal(err)}
 detail,err:=loadObserverTraceDetail(t.Context(),db.db,0x12345678,1,0)
 if err!=nil||len(detail.Receipts)!=1{t.Fatalf("trace result %+v %v",detail,err)}
 row:=detail.Receipts[0]
 if row.ForwardedSNRs==nil||len(*row.ForwardedSNRs)!=2||(*row.ForwardedSNRs)[0]!=-2||(*row.ForwardedSNRs)[1]!=3.75||row.SNR==nil||*row.SNR!=7||len(row.PathHashes)!=2{t.Fatalf("wrong SNR separation %+v",row)}
 // Direct descriptors with more forwarded SNRs than requested hashes
 // are malformed and may not turn into a reported route.
 if _,ok:=packetHeaderMetadata([]byte{0x26,0x02,0xf8,0x0f,1,0,0,0,0,0,0,0,0,0xaa});ok{t.Fatal("excess trace forwarding entries accepted")}
}
