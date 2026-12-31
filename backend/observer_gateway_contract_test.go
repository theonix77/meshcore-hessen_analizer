package main

import (
 "encoding/json"
 "os"
 "testing"
)

// Shared synthetic fixture is also generated from the real pinned Python
// SDK MessageReader in the isolated gateway CI job.
func TestPreparedGatewayObserverIngestContract(t *testing.T) {
 raw,e:=os.ReadFile("../fixtures/gateway/rx_observation.json");if e!=nil{t.Fatal(e)}
 var contract struct{Topic string `json:"topic"`;Envelope json.RawMessage `json:"envelope"`}
 if e=json.Unmarshal(raw,&contract);e!=nil{t.Fatal(e)}
 db,_:=fixture(t)
 m:=newIntegrationManager(db.db)
 if e=m.ingestObservation(t.Context(),contract.Topic,contract.Envelope,"gateway-fixture","meshcore/+/gateway-fixture/packets");e!=nil{t.Fatal(e)}
 var bytes int;var rssi,snr float64
 if e=db.db.QueryRow("SELECT raw_bytes,rssi,snr FROM observer_observations WHERE observer_id='gateway-fixture' ORDER BY id DESC LIMIT 1").Scan(&bytes,&rssi,&snr);e!=nil||bytes!=4||rssi!=-110||snr!=3.25{t.Fatalf("gateway observation: %d %f %f %v",bytes,rssi,snr,e)}
 if e=m.ingestObservation(t.Context(),contract.Topic,contract.Envelope,"different-observer","meshcore/+/+/packets");e==nil{t.Fatal("unapproved identity accepted")}
}
