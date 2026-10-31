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
 var fiftieth uint64
 for i:=0;i<52;i++{
  result,err:=db.db.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,hash_size,hop_count,trace_tag,path_hashes,rssi,snr,raw_bytes)
   VALUES(?,?,?,?,?,2,1,2,2,77,'["aa","bb"]',-90,7,20)`,
   "trace-observer-"+strconv.Itoa(i%2),"HE","meshcore/HE/test/packets",at.Add(time.Duration(i)*time.Millisecond),fp[:])
  if err!=nil{t.Fatal(err)}
  id,err:=result.LastInsertId();if err!=nil{t.Fatal(err)}
  if i==2{fiftieth=uint64(id)}
 }
 first,err:=loadObserverTraceDetail(t.Context(),db.db,77,1,0)
 if err!=nil{t.Fatal(err)}
 if !first.Truncated||len(first.Receipts)!=50||first.NextBefore!=fiftieth{t.Fatalf("first page boundary wrong: %+v",first)}
 if first.Receipts[0].TraceUnsafeForTest(){t.Fatal("unexpected helper state")}
 second,err:=loadObserverTraceDetail(t.Context(),db.db,77,1,first.NextBefore)
 if err!=nil{t.Fatal(err)}
 if second.Truncated||len(second.Receipts)!=2{t.Fatalf("second page wrong: %+v",second)}
 for _,row:=range first.Receipts{if row.ObserverID==""||row.Fingerprint==""||len(row.PathHashes)!=2{t.Fatalf("incomplete receipt: %+v",row)}}
}

// Compile-time-only method keeps the assertion above explicit without
// attributing identity or delivery semantics to a TRACE receipt.
func (x observerTraceReceipt)TraceUnsafeForTest()bool{return false}
