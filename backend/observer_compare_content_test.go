package main

import (
 "bytes"
 "context"
 "crypto/sha256"
 "testing"
 "time"
)

func TestObserverCompareContentModeRecognizesDifferentRoutingFrames(t *testing.T) {
 db,_:=fixture(t)
 now:=time.Now().UTC().Add(-time.Minute)
 content:=sha256.Sum256([]byte("shared-encrypted-content-fixture"))
 aFrame:=sha256.Sum256([]byte("path-a-frame"))
 bFrame:=sha256.Sum256([]byte("path-b-frame"))
 insert:=func(observer string,frame,contentHash []byte,received time.Time) {
  t.Helper()
  _,err:=db.db.Exec(
   "INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_content_hash,packet_version,packet_type,raw_bytes) VALUES(?,?,?,?,?,?,?,?,2)",
   observer,"HE","meshcore/HE/tests/packets",received,frame,contentHash,0,5)
  if err!=nil{t.Fatal(err)}
 }
 a,b:="mode-A","mode-B"
 insert(a,aFrame[:],content[:],now)
 insert(b,bFrame[:],content[:],now.Add(time.Second))
 frame,err:=loadObserverComparisonMode(context.Background(),db.db,a,b,24,"frame")
 if err!=nil{t.Fatal(err)}
 if frame.Both!=0||frame.OnlyA!=1||frame.OnlyB!=1||frame.Mode!="frame"||frame.SharedLatestObservationID!=""{
  t.Fatalf("full raw frames must not be collapsed: %+v",frame)
 }
 byContent,err:=loadObserverComparisonMode(context.Background(),db.db,a,b,24,"content")
 if err!=nil{t.Fatal(err)}
 if byContent.Both!=1||byContent.OnlyA!=0||byContent.OnlyB!=0||byContent.Mode!="content"||byContent.SharedLatestObservationID==""{
  t.Fatalf("same packet payload with different paths not recognized: %+v",byContent)
 }
 // Reuse of the same content outside 30 s may NOT imply a shared reception.
 insert(a,bytes.Repeat([]byte{0x55},32),bytes.Repeat([]byte{0x77},32),now.Add(-time.Minute))
 insert(b,bytes.Repeat([]byte{0x66},32),bytes.Repeat([]byte{0x77},32),now)
 far,err:=loadObserverComparisonMode(context.Background(),db.db,a,b,24,"content")
 if err!=nil{t.Fatal(err)}
 if far.Both!=1||far.OnlyA!=1||far.OnlyB!=1{
  t.Fatalf("far apart identity reused as same candidate: %+v",far)
 }
}
