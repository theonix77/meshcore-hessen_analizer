package main

import (
 "bytes"
 "context"
 "testing"
 "time"
)

func TestObserverComparisonRequiresTimeProximityForSameFingerprint(t *testing.T) {
 db, _ := fixture(t)
 now:=time.Now().UTC().Add(-time.Minute)
 add:=func(observer string,hashByte byte,at time.Time){
  t.Helper()
  if _,err:=db.db.Exec(
   "INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes) VALUES(?,?,?,?,?,2)",
   observer,"HE","meshcore/HE/test",at,bytes.Repeat([]byte{hashByte},32));err!=nil{t.Fatal(err)}
 }
 // Same fingerprint seen only one second apart is shared evidence.
 add("compare-A",1,now)
 add("compare-B",1,now.Add(time.Second))
 // Identical hash separated by >30 seconds is NOT proof of a shared packet.
 add("compare-A",2,now.Add(-time.Minute))
 add("compare-B",2,now)
 // Independent receiver-only fingerprints.
 add("compare-A",3,now)
 add("compare-B",4,now)
 got,err:=loadObserverComparison(context.Background(),db.db,"compare-A","compare-B",24)
 if err!=nil{t.Fatal(err)}
 if got.Both!=1||got.OnlyA!=2||got.OnlyB!=2||got.TotalPackets!=5||got.SharedLatestObservationID==""{
  t.Fatalf("false cross-time packet matching: %+v",got)
 }
}
