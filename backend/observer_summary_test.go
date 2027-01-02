package main

import (
	"crypto/sha256"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestObserverSummaryHoursAcceptsOnlyBoundedWindows(t *testing.T) {
	for _, input := range []struct{ raw string; expected int }{
		{"",24},{"1",1},{"6",6},{"24",24},{"168",168},
	} {
		got, err := observerSummaryHours(input.raw)
		if err != nil || got != input.expected {t.Fatalf("%q: %d %v",input.raw,got,err)}
	}
	for _, input := range []string{"-1","0","2","99999999","foo","1;DELETE FROM x"} {
		if _, err:=observerSummaryHours(input); err==nil {t.Fatalf("unsafe window %q accepted",input)}
	}
}

func TestObserverSummaryAggregatesRealReceiptsWithoutRawPayload(t *testing.T) {
	db, _ := fixture(t)
	suffix,_ := randomHex(6)
	first := "cmp-a-"+suffix
	second := "cmp-b-"+suffix
	fp := sha256.Sum256([]byte("unique synthetic packet "+suffix))
	fixed := time.Now().UTC().Add(-2*time.Minute).Truncate(30*time.Second).Add(5*time.Second)
	for _, observer := range []string{first,second} {
		_,err:=db.db.Exec(`INSERT INTO observer_observations
		(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,hash_size,hop_count,trace_tag,path_hashes,rssi,snr,raw_bytes)
		VALUES(?, 'HE', ?, ?, ?, 2, 1, 2, 3, 4242, '["aa","bb"]', -99.5, 6.5, 12)`,
			observer, "meshcore/HE/"+observer+"/packets", fixed, fp[:])
		if err!=nil {t.Fatal(err)}
	}
	_,err:=db.db.Exec(`INSERT INTO observer_observations
		(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,hash_size,hop_count,trace_tag,path_hashes,rssi,snr,raw_bytes)
		VALUES(?, 'HE', ?, ?, ?, 2, 1, 2, 3, 4242, '["aa","cc"]', -98.5, 6.0, 12)`, first, "meshcore/HE/"+first+"/packets", fixed.Add(time.Second), fp[:])
	if err!=nil {t.Fatal(err)}
	out,err:=loadObserverSummary(t.Context(),db.db,1)
	if err!=nil {t.Fatal(err)}
	if out.Source!="admin_observer_metadata" || out.WindowHours!=1 {
		t.Fatalf("untrusted summary source: %+v",out)
	}
	foundA,foundB:=false,false
	for _, row:=range out.Observers {
		if row.ObserverID==first {foundA=row.Count>0 && row.Region=="HE"}
		if row.ObserverID==second {foundB=row.Count>0 && row.Region=="HE"}
	}
	if !foundA||!foundB {t.Fatalf("missing real observer aggregates: %v",out.Observers)}
	shared:=false
	for _, row:=range out.Shared {
		if row.Fingerprint == fmtHexPrefix(fp[:8]) {
			shared = row.Observers >= 2 && row.Receipts >= 2 && row.LatestObservationID!=""
		}
	}
	if !shared {t.Fatalf("missing multiple-receiver evidence: %+v",out.Shared)}
	for _,scope:=range out.ScopeProfiles{
		if scope.LatestObservationID==""{
			t.Fatalf("Scope aggregate lacks stored receipt drilldown: %+v",scope)
		}
	}
	if len(out.Hourly)==0 || len(out.PacketTypes)==0 || len(out.PathProfiles)==0 || len(out.RepeatCandidates)==0 {
		t.Fatal("timeline, packet, path or repeat aggregates missing")
	}
	if out.PathProfiles[0].LatestObservationID=="" || out.PathProfiles[0].HashSize==nil || *out.PathProfiles[0].HashSize!=2 || out.PathProfiles[0].HopCount==nil || *out.PathProfiles[0].HopCount!=3 {
		t.Fatalf("path/hash matrix missing: %+v",out.PathProfiles)
	}
	repeatedFrameReceiptFound:=false
	for _,candidate:=range out.RepeatCandidates {
		if candidate.ObserverID==first && candidate.Fingerprint==fmtHexPrefix(fp[:8]) &&
			candidate.Receipts>=2 && candidate.LatestObservationID!="" {
			repeatedFrameReceiptFound=true
		}
	}
	if !repeatedFrameReceiptFound {
		t.Fatalf("repetition cluster lost exact packet drilldown ID: %+v",out.RepeatCandidates)
	}
	if len(out.TraceProfiles)!=1 || out.TraceProfiles[0].TraceTag!=4242 || out.TraceProfiles[0].Observers!=2 || out.TraceProfiles[0].PathVariants!=2 || out.TraceProfiles[0].LatestObservationID=="" {
		t.Fatalf("trace catalog missing: %+v",out.TraceProfiles)
	}
}

// Lower-case shortened SHA-256 is not an original packet or a sender identity.
func fmtHexPrefix(raw []byte) string {
	const digits="0123456789abcdef"
	buf:=make([]byte,len(raw)*2)
	for i,value:=range raw {buf[2*i]=digits[value>>4];buf[2*i+1]=digits[value&15]}
	return string(buf)
}

func TestObserverSummaryRejectsAnonymousAndUntrustedWindows(t *testing.T) {
	_,s:=fixture(t)
	for _, path:=range []string{
		"/api/admin/observer/summary",
		"/api/admin/observer/summary?hours=999",
	} {
		req:=httptest.NewRequest(http.MethodGet,path,nil)
		w:=httptest.NewRecorder()
		s.handler().ServeHTTP(w,req)
		if w.Code != http.StatusUnauthorized {
			t.Fatalf("%s: anonymous query was not denied: %d",path,w.Code)
		}
	}
}

func TestObserverSummaryDetectsCrossWidthVerifiedPrefixAmbiguity(t *testing.T){
 db,_:=fixture(t)
 now:=time.Now().UTC().Add(-time.Minute)
 for i,prefix:=range [][]byte{{0xaa},{0xaa,0xbb}}{
  publicNode:=sha256.Sum256([]byte{0x30,byte(i)})
  fingerprint:=sha256.Sum256([]byte{0x40,byte(i)})
  _,err:=db.db.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified)
   VALUES('collision-observer','HE','internal',?,?,4,101,?,?,2,TRUE)`,
   now,fingerprint[:],publicNode[:],prefix)
  if err!=nil{t.Fatal(err)}
 }
 summary,err:=loadObserverSummary(t.Context(),db.db,1)
 if err!=nil{t.Fatal(err)}
 found:=false
 for _,diagnostic:=range summary.Diagnostics{
  if diagnostic.Code=="HASH_AMBIGUITY" && diagnostic.Count>=1{found=true}
 }
 if !found{t.Fatalf("one-byte prefix and its two-byte extension must be reported as overlapping identity candidates: %+v",summary.Diagnostics)}
}

func TestObserverSummaryExcludesOutOfRangePersistedTraceTagsWithoutLosingAnalytics(t *testing.T){
 db,_:=fixture(t)
 fp:=sha256.Sum256([]byte("bad-trace-summary-"+t.Name()))
 result,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,trace_tag)
  VALUES('invalid-trace-summary','HE','internal',UTC_TIMESTAMP(6),?,9,24,4294967296)`,fp[:])
 if err!=nil{t.Fatal(err)}
 id,err:=result.LastInsertId();if err!=nil{t.Fatal(err)}
 t.Cleanup(func(){_,_ = db.db.Exec("DELETE FROM observer_observations WHERE id=?",id)})
 summary,err:=loadObserverSummary(t.Context(),db.db,1)
 if err!=nil{t.Fatal(err)}
 found:=false
 for _,diagnostic:=range summary.Diagnostics{
  if diagnostic.Code=="INVALID_TRACE_TAG"&&diagnostic.Count>=1{found=true}
 }
 if !found{t.Fatalf("32-bit TRACE overflow not disclosed: %+v",summary.Diagnostics)}
 for _,profile:=range summary.TraceProfiles{
  if profile.LatestObservationID==fmt.Sprint(id){
   t.Fatalf("invalid BIGINT tag incorrectly converted into valid uint32: %+v",profile)
  }
 }
}
