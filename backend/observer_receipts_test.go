package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"encoding/hex"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestObserverReceiptsCorrelatesFullFingerprintAnd30SecondWindow(t *testing.T) {
	db, _ := fixture(t)
	hash := sha256.Sum256([]byte("unique-test-receipts-" + t.Name()))
	_, _ = db.db.Exec("DELETE FROM observer_observations WHERE packet_fingerprint=?", hash[:])
	t.Cleanup(func() { _, _ = db.db.Exec("DELETE FROM observer_observations WHERE packet_fingerprint=?", hash[:]) })
	now := time.Now().UTC().Add(-2*time.Minute).Truncate(time.Second)
	insert := func(observer string, at time.Time) uint64 {
		t.Helper()
		q, err := db.db.Exec(`INSERT INTO observer_observations
			(observer_id,region_code,topic,received_at,packet_fingerprint,rssi,snr,raw_bytes)
			VALUES(?, 'HE', 'not-for-export', ?, ?, -103.0, 4.5, 24)`, observer, at, hash[:])
		if err != nil { t.Fatal(err) }
		id, err := q.LastInsertId()
		if err != nil { t.Fatal(err) }
		return uint64(id)
	}
	id := insert("HE-test-1", now)
	insert("HE-test-2", now.Add(8*time.Second))
	insert("HE-too-late", now.Add(40*time.Second))
	evidence, err := loadObserverReceipts(t.Context(), db.db, id)
	if err != nil { t.Fatal(err) }
	if evidence.AnchorID!=strconv.FormatUint(id,10) || evidence.ReceiptCount!=2 || evidence.ObserverCount!=2 ||
		evidence.Truncated || len(evidence.Receipts)!=2 || evidence.TimeWindowSecs!=30 {
		t.Fatalf("correlation must include exactly two receivers: %+v", evidence)
	}
	if len(evidence.FullFingerprint)!=64 || evidence.FullFingerprint!=hex.EncodeToString(hash[:]) ||
        len(evidence.Fingerprint)!=16 {
        t.Fatalf("admin-only full SHA-256 lookup does not preserve short list prefix: %+v",evidence)
    }
    if evidence.Receipts[0].OffsetMs!=0 || evidence.Receipts[1].OffsetMs!=8000 {
		t.Fatalf("unexpected timing order: %+v", evidence.Receipts)
	}
	encoded, err := json.Marshal(evidence)
	if err!=nil { t.Fatal(err) }
	for _, forbidden := range []string{"not-for-export", "raw_packet", "topic", "secret", "payload"} {
		if strings.Contains(strings.ToLower(string(encoded)), forbidden) {
			t.Errorf("protected comparison contained %q", forbidden)
		}
	}
	if _, err := loadObserverReceipts(t.Context(),db.db,0);err==nil {
		t.Fatal("nonexistent observation accepted")
	}
}

func TestObserverReceiptsCannotBeReadAnonymously(t *testing.T) {
	_, server := fixture(t)
	for _, url:=range []string{
		"/api/admin/observer/receipts?id=1",
		"/api/admin/observer/receipts?id=1%20OR%201=1",
		"/api/admin/observer/receipts",
	} {
		req:=httptest.NewRequest(http.MethodGet,url,nil)
		res:=httptest.NewRecorder()
		server.handler().ServeHTTP(res,req)
		if res.Code!=http.StatusUnauthorized {
			t.Fatalf("%s: unauthenticated request status %d",url,res.Code)
		}
	}
}

func TestObserverReceiptsResolvesPathHashesWithoutHidingCollisions(t *testing.T) {
	db, _ := fixture(t)
	now := time.Now().UTC().Add(-time.Minute)
	packetHash := sha256.Sum256([]byte("path-resolution-anchor-" + t.Name()))
	result, err := db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,hash_size,hop_count,path_hashes) VALUES('path-anchor','HE','internal',?,?,9,24,1,2,JSON_ARRAY('aa','bb'))`, now, packetHash[:])
	if err != nil { t.Fatal(err) }
	anchorID, err := result.LastInsertId()
	if err != nil { t.Fatal(err) }
	for index, nodeHash := range [][]byte{
		append([]byte{0xaa}, bytes.Repeat([]byte{0x11},31)...),
		append([]byte{0xaa}, bytes.Repeat([]byte{0x22},31)...),
		append([]byte{0xbb}, bytes.Repeat([]byte{0x33},31)...),
	} {
		fp := sha256.Sum256([]byte{byte(index)})
		nodePseudonym := sha256.Sum256(nodeHash)
		if _, err = db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified,advert_name) VALUES('path-catalog','HE','internal',?,?,4,101,?,?,2,TRUE,?)`, now, fp[:], nodePseudonym[:], nodeHash[:1], "Node"); err != nil {
			t.Fatal(err)
		}
	}
	// A single verified public key may advertise different public names over time.
	// This must not turn one identity into a fictitious prefix collision.
	duplicateKey := append([]byte{0xbb}, bytes.Repeat([]byte{0x33},31)...)
	duplicateFingerprint := sha256.Sum256([]byte("same-verified-node-renamed-" + t.Name()))
	duplicatePseudonym := sha256.Sum256(duplicateKey)
	if _, err = db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified,advert_name) VALUES('path-catalog','HE','internal',?,?,4,101,?,?,2,TRUE,?)`, now.Add(time.Second), duplicateFingerprint[:], duplicatePseudonym[:], duplicateKey[:1], "Renamed Node"); err != nil {
		t.Fatal(err)
	}
	out, err := loadObserverReceipts(t.Context(), db.db, uint64(anchorID))
	if err != nil { t.Fatal(err) }
	if len(out.PathResolutions) != 2 || out.PathResolutions[0].State != "ambiguous" || len(out.PathResolutions[0].Matches) != 2 {
		t.Fatalf("collision was hidden: %+v", out.PathResolutions)
	}
	if out.PathResolutions[1].State != "unique" || len(out.PathResolutions[1].Matches) != 1 || out.PathResolutionLimited {
		t.Fatalf("unique verified path resolution missing: %+v", out.PathResolutions)
	}
}

func TestObserverReceiptsNeverUseFutureAdvertForHistoricalPathIdentity(t *testing.T) {
 db,_:=fixture(t)
 at:=time.Now().UTC().Add(-5*time.Minute).Truncate(time.Second)
 frame:=sha256.Sum256([]byte("future-only-path-anchor-"+t.Name()))
 record,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,hash_size,hop_count,path_hashes,trace_tag)
  VALUES('temporal-anchor','HE','internal',?,?,9,24,1,1,JSON_ARRAY('c7de11'),4294967296)`,at,frame[:])
 if err!=nil{t.Fatal(err)}
 id,err:=record.LastInsertId();if err!=nil{t.Fatal(err)}
 publicKey:=append([]byte{0xc7,0xde,0x11},bytes.Repeat([]byte{0x99},29)...)
 pseudonym:=sha256.Sum256(publicKey)
 fp:=sha256.Sum256([]byte("future-only-advert-"+t.Name()))
 _,err=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified)
  VALUES('future-only','HE','internal',?,?,4,101,?,UNHEX('c7de11'),2,TRUE)`,at.Add(time.Second),fp[:],pseudonym[:])
 if err!=nil{t.Fatal(err)}
 historical,err:=loadObserverReceipts(t.Context(),db.db,uint64(id))
 if err!=nil{t.Fatal(err)}
 if historical.TraceTag!=nil{
  t.Fatalf("overflowing 64-bit TRACE tag was silently coerced into uint32: %+v",historical.TraceTag)
 }
 if len(historical.PathResolutions)!=1 || historical.PathResolutions[0].State!="unknown" ||
   len(historical.PathResolutions[0].Matches)!=0 {
  t.Fatalf("a later signed ADVERT retroactively identified an earlier packet: %+v",historical.PathResolutions)
 }
 // A real ADVERT received before the anchor is admissible as historical
 // candidate evidence without implying physical sender or forwarding proof.
 olderFP:=sha256.Sum256([]byte("earlier-signed-advert-"+t.Name()))
 _,err=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified)
  VALUES('past-only','HE','internal',?,?,4,101,?,UNHEX('c7de11'),2,TRUE)`,at.Add(-time.Second),olderFP[:],pseudonym[:])
 if err!=nil{t.Fatal(err)}
 historical,err=loadObserverReceipts(t.Context(),db.db,uint64(id))
 if err!=nil{t.Fatal(err)}
 if len(historical.PathResolutions)!=1 || historical.PathResolutions[0].State!="unique" ||
    len(historical.PathResolutions[0].Matches)!=1 {
  t.Fatalf("actual prior signed identity evidence unexpectedly unavailable: %+v",historical.PathResolutions)
 }
}

func TestObserverReceiptShortSignedPrefixBlocksFalseUniqueRoutingIdentity(t *testing.T){
 db,_:=fixture(t)
 at:=time.Now().UTC().Add(-2*time.Minute)
 frame:=sha256.Sum256([]byte("anchor-short-key-"+t.Name()))
 record,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,hash_size,hop_count,path_hashes)
  VALUES('short-key-anchor','HE','internal',?,?,9,24,3,1,JSON_ARRAY('f1e299'))`,at,frame[:])
 if err!=nil{t.Fatal(err)}
 anchorID,err:=record.LastInsertId();if err!=nil{t.Fatal(err)}
 candidates:=[]struct{name,prefix string}{
  {"Exact three bytes","f1e299"},
  {"Possible one byte","f1"},
 }
 for i,item:=range candidates {
  pseudo:=sha256.Sum256([]byte(t.Name()+item.name))
  fp:=sha256.Sum256([]byte{0x8f,byte(i)})
  _,err:=db.db.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,
    advert_node_hash,advert_prefix,advert_role,advert_verified,advert_name)
   VALUES('short-key-advert','HE','internal',?,?,4,101,?,UNHEX(?),2,TRUE,?)`,
   at.Add(-time.Second),fp[:],pseudo[:],item.prefix,item.name)
  if err!=nil{t.Fatal(err)}
 }
 out,err:=loadObserverReceipts(t.Context(),db.db,uint64(anchorID))
 if err!=nil{t.Fatal(err)}
 if len(out.PathResolutions)!=1 || out.PathResolutions[0].State!="ambiguous" ||
  len(out.PathResolutions[0].Matches)!=2 {
  t.Fatalf("short on-air ADVERT prefix must block purported unique 3-byte identity: %+v",out.PathResolutions)
 }
 states:=map[string]bool{}
 for _,c:=range out.PathResolutions[0].Matches {states[c.PrefixEvidence]=true}
 if !states["full_prefix_match"] || !states["short_prefix_possible"] {
  t.Fatalf("packet candidates do not distinguish proven versus possible prefix: %+v",out.PathResolutions[0].Matches)
 }
}
