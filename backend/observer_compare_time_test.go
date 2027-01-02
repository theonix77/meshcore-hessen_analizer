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

func TestObserverComparisonSeparatesRepeatedIdenticalHashesByReceptionEpisode(t *testing.T){
 db,_:=fixture(t)
 suffix,err:=randomHex(8);if err!=nil{t.Fatal(err)}
 a,b:="episodes-A-"+suffix,"episodes-B-"+suffix
 t.Cleanup(func(){
  _,_ = db.db.Exec("DELETE FROM observer_observations WHERE observer_id IN (?,?)",a,b)
 })
 now:=time.Now().UTC().Add(-10*time.Minute).Truncate(time.Second)
 shared:=bytes.Repeat([]byte{0xb9},32)
 add:=func(observer string,at time.Time){
  t.Helper()
  _,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes)
  VALUES(?,'HE','internal',?,?,24)`,observer,at,shared)
  if err!=nil{t.Fatal(err)}
 }
 // Same exact fingerprint in three different temporal episodes:
 // first episode received by both, second by A only, third by B only.
 add(a,now)
 add(b,now.Add(time.Second))
 add(a,now.Add(2*time.Second)) // duplicate same-station receipt, same episode
 add(a,now.Add(100*time.Second))
 add(b,now.Add(200*time.Second))
 got,err:=loadObserverComparisonMode(context.Background(),db.db,a,b,24,"frame")
 if err!=nil{t.Fatal(err)}
 if got.Both!=1||got.OnlyA!=1||got.OnlyB!=1||got.TotalPackets!=3||
  got.SharedLatestObservationID==""{
  t.Fatalf("repeated same hash at three different times was falsely collapsed: %+v",got)
 }
}
