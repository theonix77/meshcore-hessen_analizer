package main

import (
	"context"
	"crypto/sha256"
	"strings"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"testing"
	"time"
)

func TestTopicIdentity(t *testing.T) {
	region, observer, ok := topicIdentity("meshcore/HE/observer-1/packets", "observer-1", "meshcore/+/observer-1/packets")
	if !ok || region != "HE" || observer != "observer-1" {
		t.Fatalf("gültiger Topic nicht erkannt: %q %q %v", region, observer, ok)
	}
	if _, _, ok = topicIdentity("foreign/topic", "observer-1", "meshcore/+/observer-1/packets"); ok {
		t.Fatal("Topic ohne Observer-Kennung akzeptiert")
	}
	if _, _, ok = topicIdentity("meshcore/HE/attacker/packets", "observer-1", "meshcore/+/+/packets"); ok {
		t.Fatal("sender-controlled observer identity accepted")
	}
	if region, observer, ok = topicIdentity("meshcore/HE/packets", "observer-1", "meshcore/+/packets"); !ok || region != "HE" || observer != "observer-1" {
		t.Fatal("configured observer identity was not applied to trusted three-part topic")
	}
}

func TestObserverAnalyticsSearchAndCursorPagination(t *testing.T) {
	db, s := fixture(t)
	suffix, _ := randomHex(4)
	fingerprint := make([]byte, 32)
	for i := 0; i < 26; i++ {
		fingerprint[0] = byte(i)
		observer := fmt.Sprintf("corescope-search-%s-%02d", suffix, i)
		if _, err := db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes)
			VALUES(?, 'HE', ?, UTC_TIMESTAMP(6), ?, 2)`, observer, "meshcore/HE/"+observer+"/packets", fingerprint); err != nil {
			t.Fatal(err)
		}
	}
	read := func(path string) map[string]any {
		w := httptest.NewRecorder()
		r := httptest.NewRequest("GET", path, nil)
		s.observerAnalytics(w, r, adminSession{role: "admin"})
		if w.Code != 200 {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body.String())
		}
		var body map[string]any
		if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
			t.Fatal(err)
		}
		return body
	}
	first := read("/api/admin/observer/observations?hours=1&limit=25&search=corescope-search-" + suffix)
	if first["has_more"] != true || len(first["observations"].([]any)) != 25 {
		t.Fatalf("first page: %#v", first)
	}
	cursor := first["next_cursor"].(string)
	second := read(fmt.Sprintf("/api/admin/observer/observations?hours=1&limit=25&search=corescope-search-%s&before=%s", suffix, cursor))
	if second["has_more"] != false || len(second["observations"].([]any)) != 1 {
		t.Fatalf("second page: %#v", second)
	}
}

func TestObserverHelpersRejectUntrustedValues(t *testing.T) {
	if value := boundedSignal(json.RawMessage(`999`), -180, 20); value != nil {
		t.Fatal("unplausibler RSSI akzeptiert")
	}
	value := boundedSignal(json.RawMessage(`"-101.5"`), -180, 20)
	if value == nil || *value != -101.5 {
		t.Fatalf("numerischer String nicht erkannt: %v", value)
	}
	old := json.RawMessage(`"2020-01-01T00:00:00Z"`)
	if parsed := reportedTime(old); parsed == nil || parsed.After(time.Now()) {
		t.Fatal("Zeitstempel nicht deterministisch geparst")
	}
}

func TestPacketHeaderMetadataUsesPublicMeshCoreLayout(t *testing.T) {
	meta, ok := packetHeaderMetadata([]byte{0x49, 0x00, 0xaa})
	if !ok || meta.PacketType != 2 || meta.RouteType != 1 || meta.Version != 1 || meta.HashSize != 1 || meta.HopCount != 0 {
		t.Fatalf("öffentlicher Header falsch gelesen: %+v ok=%v", meta, ok)
	}
	if _, ok = packetHeaderMetadata([]byte{0x00, 0x00}); ok {
		t.Fatal("Transportpaket ohne Transportcodes akzeptiert")
	}
	transport, ok := packetHeaderMetadata([]byte{0x00, 0x12, 0x34, 0xab, 0xcd, 0x00, 0xaa})
	if !ok || transport.ScopeState != "unresolved" || hex.EncodeToString(transport.TransportCode1) != "1234" || hex.EncodeToString(transport.TransportCode2) != "abcd" {
		t.Fatalf("transport/scope metadata: %+v ok=%v", transport, ok)
	}
	for _, frame := range [][]byte{
  {0x11, 0x00}, // v1 with no payload
  {0x51, 0x00}, // future version with no payload
  {0x00, 0x01, 0x02, 0x03, 0x04, 0x00}, // transport frame without payload
 } {
  if _, ok := packetHeaderMetadata(frame); ok {
   t.Fatalf("empty-payload MeshCore frame accepted: %x", frame)
  }
 }
 	if _, ok = packetHeaderMetadata([]byte{0x01, 0xc0}); ok {
		t.Fatal("reservierte Hashbreite akzeptiert")
	}
	// 22 path hashes at 3 bytes are 66 bytes, above MeshCore MAX_PATH_SIZE.
	overlong := append([]byte{0x15, byte((2 << 6) | 22)}, make([]byte, 67)...)
	if _, ok = packetHeaderMetadata(overlong); ok {
		t.Fatal("überlanger Pfad mit 66 Byte als gültige Funkframe-Pfadfolge akzeptiert")
	}
	// The 64-byte firmware limit must remain inclusive.
	atLimit := append([]byte{0x15, byte((1 << 6) | 32)}, make([]byte, 65)...)
	if _, ok = packetHeaderMetadata(atLimit); !ok {
		t.Fatal("zulässiger 64-Byte-Pfad wurde verworfen")
	}

}

func TestFuturePayloadVersionMustNotDecodeV1TraceOrAdvertFields(t *testing.T) {
	// v2 has the same public outer header/path structure but its payload
	// interpretation remains unspecified. A v2 TRACE-looking body must never
	// be accepted as a verified v1 TRACE path/tag.
	v1Trace := []byte{0x26, 0x02, 0x1a, 0x0f, 0x78, 0x56, 0x34, 0x12, 0, 0, 0, 0, 0, 0xaa, 0xbb}
	v2Trace := append([]byte(nil), v1Trace...)
	v2Trace[0] |= 0x40
	meta, ok := packetHeaderMetadata(v2Trace)
	if !ok || meta.Version != 1 {
		t.Fatalf("v2 public packet envelope not readable: %+v %v", meta, ok)
	}
	if meta.TraceTag != nil || meta.HashSize != 1 || meta.HopCount != 2 ||
		len(meta.PathHashes) != 2 || meta.PathHashes[0] != "1a" || meta.PathHashes[1] != "0f" {
		t.Fatalf("future TRACE incorrectly parsed as v1: %+v", meta)
	}
	if digest, valid := packetContentIdentity(v2Trace, meta); valid || digest != nil {
		t.Fatal("future packet incorrectly received a v1 content hash")
	}
	// Even a future ADVERT with bytes resembling the v1 Ed25519 layout
	// must never claim an authenticated v1 node identity.
	v2Advert := append([]byte{0x51, 0x00}, make([]byte, 101)...)
	meta, ok = packetHeaderMetadata(v2Advert)
	if !ok || meta.Version != 1 || meta.AdvertVerified != nil ||
		len(meta.AdvertNodeHash) != 0 || meta.AdvertRole != nil ||
		meta.AdvertName != "" || meta.AdvertLat != nil || meta.AdvertLon != nil {
		t.Fatalf("future ADVERT incorrectly attributed to a v1 node: %+v", meta)
	}
}

func TestPacketMetadataDecodesTraceTagPathAndAdvertIdentity(t *testing.T) {
	trace := []byte{0x26, 0x02, 0x1a, 0x0f, 0x78, 0x56, 0x34, 0x12, 0, 0, 0, 0, 0, 0xaa, 0xbb}
	meta, ok := packetHeaderMetadata(trace)
	if !ok || meta.TraceTag == nil || *meta.TraceTag != 0x12345678 || meta.HopCount != 2 || len(meta.PathHashes) != 2 || meta.PathHashes[0] != "aa" {
		t.Fatalf("trace metadata: %+v %v", meta, ok)
	}
	pub, priv, _ := ed25519.GenerateKey(rand.Reader)
	payload := make([]byte, 101)
	copy(payload[:32], pub)
	payload[32] = 1
	payload[100] = 0x82
	signed := append(append([]byte{}, payload[:36]...), payload[100:]...)
	copy(payload[36:100], ed25519.Sign(priv, signed))
	advert := append([]byte{0x11, 0x00}, payload...)
	meta, ok = packetHeaderMetadata(advert)
	if !ok || len(meta.AdvertNodeHash) != 32 || meta.AdvertRole == nil || *meta.AdvertRole != 2 || len(meta.AdvertPrefix) != 1 || meta.AdvertPrefix[0] != pub[0] || meta.AdvertVerified == nil || !*meta.AdvertVerified || meta.AdvertTimestamp == nil || *meta.AdvertTimestamp != 1 {
		t.Fatalf("advert metadata: %+v %v", meta, ok)
	}
	advert[2+36] ^= 1
	if _, ok = packetHeaderMetadata(advert); ok {
		t.Fatal("invalid advert signature accepted")
	}
}

func TestObserverIngestStoresMetadataWithoutRawPayload(t *testing.T) {
	db, _ := fixture(t)
	manager := newIntegrationManager(db.db)
	payload := []byte(`{"raw":"0201aabb","origin":"nicht speichern","RSSI":-110,"snr":3.25,"text":"privat","key":"geheim"}`)
	if err := manager.ingestObservation(t.Context(), "meshcore/HE/observer-2/packets", payload, "observer-2", "meshcore/+/observer-2/packets"); err != nil {
		t.Fatal(err)
	}
	var observer, region, scopeState string
	var bytes int
	var rssi, snr float64
	var version, hashSize, hopCount int
	if err := db.db.QueryRow("SELECT observer_id,region_code,raw_bytes,rssi,snr,packet_version,hash_size,hop_count,scope_state FROM observer_observations ORDER BY id DESC LIMIT 1").Scan(&observer, &region, &bytes, &rssi, &snr, &version, &hashSize, &hopCount, &scopeState); err != nil {
		t.Fatal(err)
	}
	if version != 0 || hashSize != 1 || hopCount != 1 {
		t.Fatalf("decoder metadata %d/%d/%d", version, hashSize, hopCount)
	}
	if observer != "observer-2" || region != "HE" || bytes != 4 || rssi != -110 || snr != 3.25 {
		t.Fatalf("unerwartete Metadaten: %q %q %d %.2f %.2f", observer, region, bytes, rssi, snr)
	}
	if scopeState != "unscoped" {
		t.Fatalf("unexpected scope state %q", scopeState)
	}
	var columns int
	if err := db.db.QueryRow(`SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='observer_observations' AND column_name IN ('raw','payload','text','key')`).Scan(&columns); err != nil || columns != 0 {
		t.Fatalf("sensitive Rohdatenspalte vorhanden: %d %v", columns, err)
	}
	if err := manager.ingestObservation(t.Context(), "meshcore/HE/observer-2/packets", []byte(`{"raw":"not-hex"}`), "observer-2", "meshcore/+/observer-2/packets"); err == nil {
		t.Fatal("ungültiges Raw-Hex akzeptiert")
	}
}

// DUP=1 alone cannot establish that this process has already stored the
// earlier PUBLISH. The same frame can also be received twice with distinct
// RSSI observations on a single source. Preserve both records.
func TestObserverMQTTDupNeverSuppressesUnprovenReception(t *testing.T) {
 db, _ := fixture(t)
 manager := newIntegrationManager(db.db)
 suffix, err := randomHex(6)
 if err != nil { t.Fatal(err) }
 observer := "multibroker-" + suffix
 topic := "meshcore/HE/" + observer + "/packets"
 filter := "meshcore/+/+/packets"
 sources := []string{strings.Repeat("a", 32), strings.Repeat("b", 32)}
 for _, source := range sources {
  ctx := context.WithValue(context.Background(), observerSourceContextKey{}, source)
  first := []byte(`{"raw":"0201aabb","rssi":-95}`)
  second := []byte(`{"raw":"0201aabb","rssi":-105}`)
  // A DUP-marked first delivery is legal after reconnect. A later
  // delivery of the same frame need not be a repeat of that application event.
  for _, delivery := range []struct{payload []byte; duplicate bool}{
   {first, source == sources[1]},
   {second, true},
  } {
   if err := manager.ingestObservationDelivery(ctx, topic, delivery.payload, observer, filter, delivery.duplicate); err != nil { t.Fatal(err) }
  }
 }
 rows, err := db.db.Query(`SELECT source_id, COUNT(*), MIN(rssi), MAX(rssi)
   FROM observer_observations WHERE observer_id=? GROUP BY source_id`, observer)
 if err != nil { t.Fatal(err) }
 defer rows.Close()
 observed := map[string]int{}
 for rows.Next() {
  var source string
  var count int
  var minRSSI, maxRSSI float64
  if err := rows.Scan(&source, &count, &minRSSI, &maxRSSI); err != nil { t.Fatal(err) }
  if minRSSI != -105 || maxRSSI != -95 { t.Fatalf("loss of distinct reception metadata for %s: %v %v", source, minRSSI, maxRSSI) }
  observed[source] = count
 }
 if err := rows.Err(); err != nil { t.Fatal(err) }
 if len(observed) != 2 || observed[sources[0]] != 2 || observed[sources[1]] != 2 {
  t.Fatalf("independent or repeated observations suppressed: %#v", observed)
 }
}

func TestObserverMQTTDupDoesNotBypassValidation(t *testing.T) {
 db, _ := fixture(t)
 manager := newIntegrationManager(db.db)
 observer := "dup-invalid"
 topic := "meshcore/HE/" + observer + "/packets"
 ctx := context.WithValue(context.Background(), observerSourceContextKey{}, strings.Repeat("c", 32))
 for _, sample := range []struct{topic string; raw []byte}{
  {"meshcore/HE/other/packets", []byte(`{"raw":"0201aabb"}`)},
  {topic, []byte(`{"raw":"not-hex"}`)},
  {topic, []byte(`{"raw":`)},
 } {
  if err := manager.ingestObservationDelivery(ctx, sample.topic, sample.raw, observer, "meshcore/+/+/packets", true); err == nil {
   t.Fatalf("invalid MQTT DUP delivery accepted: %s", sample.topic)
  }
 }
 var count int
 if err := db.db.QueryRow("SELECT COUNT(*) FROM observer_observations WHERE observer_id=?", observer).Scan(&count); err != nil { t.Fatal(err) }
 if count != 0 { t.Fatalf("invalid MQTT DUP delivery persisted %d rows", count) }
}

func TestObserverRESTHistoryRejectsOverflowingStoredWireMetadata(t *testing.T){
 db,s:=fixture(t)
 suffix,_:=randomHex(8)
 observer:="observer-overflow-"+suffix
 fingerprint:=sha256.Sum256([]byte(t.Name()+suffix))
 result,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_version,
   packet_type,route_type,hash_size,hop_count,trace_tag,advert_role,raw_bytes)
  VALUES(?,'HE','internal',UTC_TIMESTAMP(6),?,300,300,300,300,300,4294967296,300,24)`,
  observer,fingerprint[:])
 if err!=nil{t.Fatal(err)}
 id,err:=result.LastInsertId()
 if err!=nil{t.Fatal(err)}
 t.Cleanup(func(){_,_ = db.db.Exec("DELETE FROM observer_observations WHERE id=?",id)})
 w:=httptest.NewRecorder()
 req:=httptest.NewRequest("GET","/api/admin/observer/observations?hours=1&limit=25&search="+observer,nil)
 s.observerAnalytics(w,req,adminSession{role:"admin"})
 if w.Code!=200{t.Fatalf("HTTP %d: %s",w.Code,w.Body.String())}
 var response struct{Observations []observerObservation `json:"observations"`}
 if err:=json.Unmarshal(w.Body.Bytes(),&response);err!=nil{t.Fatal(err)}
 if len(response.Observations)!=1{t.Fatalf("expected one test frame, got %d",len(response.Observations))}
 got:=response.Observations[0]
 if got.ID!=fmt.Sprint(id){t.Fatalf("64-bit ID lost: %s, expected %d",got.ID,id)}
 if got.PacketVersion!=nil||got.PacketType!=nil||got.RouteType!=nil||
   got.HashSize!=nil||got.HopCount!=nil||got.TraceTag!=nil||got.AdvertRole!=nil {
  t.Fatalf("stored SMALLINT/BIGINT values wrapped into valid on-air metadata: %+v",got)
 }
}

func TestObserverHistoryLiteralHashSearchDoesNotInterpretSQLWildcards(t *testing.T){
 db,s:=fixture(t)
 suffix,_:=randomHex(8)
 observer:="literal-search-"+suffix
 fp:=sha256.Sum256([]byte(observer))
 result,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes)
  VALUES(?,'HE','internal',UTC_TIMESTAMP(6),?,24)`,observer,fp[:])
 if err!=nil{t.Fatal(err)}
 id,err:=result.LastInsertId()
 if err!=nil{t.Fatal(err)}
 t.Cleanup(func(){_,_ = db.db.Exec("DELETE FROM observer_observations WHERE id=?",id)})
 for _,tc:=range []struct{search string;want int}{
  {suffix,1}, // Observer's exact textual substring.
  {"%25",0}, // SQL LIKE would match everything.
  {"_",0},   // A literal underscore, not an SQL single-character wildcard.
 }{
  w:=httptest.NewRecorder()
  req:=httptest.NewRequest("GET","/api/admin/observer/observations?hours=1&limit=25&observer="+observer+"&search="+tc.search,nil)
  s.observerAnalytics(w,req,adminSession{role:"admin"})
  if w.Code!=200{t.Fatalf("search %q HTTP %d: %s",tc.search,w.Code,w.Body.String())}
  var response struct{Observations []observerObservation `json:"observations"`}
  if err:=json.Unmarshal(w.Body.Bytes(),&response);err!=nil{t.Fatal(err)}
  if len(response.Observations)!=tc.want{
   t.Errorf("literal search %q returned %d, want %d",tc.search,len(response.Observations),tc.want)
  }
 }
}

func TestCentralSearchSignedNamesAndExactPseudonyms(t *testing.T) {
 db,s:=fixture(t)
 suffix,_:=randomHex(8)
 observer:="search-origin-"+suffix
 node:=sha256.Sum256([]byte("signed-node-"+suffix))
 forged:=sha256.Sum256([]byte("unverified-node-"+suffix))
 name:="SearchNode-"+suffix
 fingerprint:=sha256.Sum256([]byte("search-packet-"+suffix))
 for i,x:=range []struct{verified bool; hash [32]byte}{{true,node},{false,forged}}{
  _,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes,advert_node_hash,advert_verified,advert_name) VALUES(?,'HE','internal',?,?,24,?,?,?)`,observer,time.Now().UTC().Add(-time.Duration(i)*time.Second),fingerprint[:],x.hash[:],x.verified,name)
  if err!=nil{t.Fatal(err)}
 }
 t.Cleanup(func(){_,_=db.db.Exec("DELETE FROM observer_observations WHERE observer_id=?",observer)})
 query:=func(term string) []observerObservation{
  w:=httptest.NewRecorder()
  r:=httptest.NewRequest("GET","/api/admin/observer/observations?hours=1&limit=25&search_only=1&search="+term,nil)
  s.observerAnalytics(w,r,adminSession{role:"admin"})
  if w.Code!=200 {t.Fatalf("central search HTTP %d: %s",w.Code,w.Body.String())}
  var data struct{Observations []observerObservation;Series []observerSeriesPoint}
  if err:=json.Unmarshal(w.Body.Bytes(),&data);err!=nil{t.Fatal(err)}
  if len(data.Series)!=0 {t.Fatal("unneeded aggregate returned by quick search")}
  return data.Observations
 }
 rows:=query(name)
 if len(rows)!=1||!rows[0].AdvertVerified||rows[0].AdvertSearchNodeID!=hex.EncodeToString(node[:])||rows[0].AdvertName!=name{
  t.Fatalf("signed-name lookup returned incorrect evidence: %+v",rows)
 }
 rows=query(hex.EncodeToString(forged[:]))
 if len(rows)!=1||rows[0].AdvertVerified||rows[0].AdvertSearchNodeID!=""||rows[0].AdvertName!=""{
  t.Fatalf("unverified identity escaped evidence boundary: %+v",rows)
 }
 rows=query(hex.EncodeToString(node[:]))
 if len(rows)!=1||rows[0].AdvertSearchNodeID!=hex.EncodeToString(node[:]){t.Fatalf("exact pseudonym lookup failed: %+v",rows)}
}
func TestCentralSearchRequiresAdminAndExplicitTerm(t *testing.T){
 for _,x:=range []struct{role string;code int}{{"auditor",403},{"admin",400}}{
  w:=httptest.NewRecorder()
  (&server{}).observerAnalytics(w,httptest.NewRequest("GET","/api/admin/observer/observations?search_only=1",nil),adminSession{role:x.role})
  if w.Code!=x.code{t.Fatalf("role %s got %d want %d",x.role,w.Code,x.code)}
 }
}

func TestObserverAnalyticsMinimumDistinctObservers(t *testing.T) {
 db,s:=fixture(t)
 suffix,_:=randomHex(8)
 prefix:="min-rx-"+suffix
 paired:=sha256.Sum256([]byte(prefix+"pair"))
 single:=sha256.Sum256([]byte(prefix+"single"))
 now:=time.Now().UTC()
 t.Cleanup(func(){_,_=db.db.Exec("DELETE FROM observer_observations WHERE observer_id LIKE ?",prefix+"%")})
 // 26 repeated rows from A, one from B and an old third observer.
 // A different fingerprint seen twice only by A must not qualify.
 for i:=0;i<30;i++{
  id,fp,at:=prefix+"-A",paired,now
  if i==26 {id=prefix+"-B"}
  if i==27 {id=prefix+"-C";at=now.Add(-time.Minute)}
  if i>=28 {fp=single}
  if _,err:=db.db.Exec("INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes) VALUES(?,'HE','internal',?,?,24)",id,at,fp[:]);err!=nil{t.Fatal(err)}
 }
 read:=func(query string)map[string]any{
  w:=httptest.NewRecorder()
  s.observerAnalytics(w,httptest.NewRequest("GET","/api/admin/observer/observations?hours=1&limit=25&search="+prefix+query,nil),adminSession{role:"admin"})
  if w.Code!=200 {t.Fatalf("HTTP %d: %s",w.Code,w.Body.String())}
  var body map[string]any
  if err:=json.Unmarshal(w.Body.Bytes(),&body);err!=nil{t.Fatal(err)}
  return body
 }
 first:=read("&min_observers=2")
 if first["has_more"]!=true||len(first["observations"].([]any))!=25 {t.Fatalf("first: %#v",first)}
 for _,item:=range first["observations"].([]any){
  if item.(map[string]any)["seen_by"]!=float64(2){t.Fatalf("non-distinct or wrong time-window count: %#v",item)}
 }
 var total float64
 for _,item:=range first["series"].([]any){total+=item.(map[string]any)["packets"].(float64)}
 if total!=27 {t.Fatalf("aggregate must use same filter: %v",total)}
 second:=read("&min_observers=2&before="+first["next_cursor"].(string))
 if second["has_more"]!=false||len(second["observations"].([]any))!=2 {t.Fatalf("second: %#v",second)}
 third:=read("&min_observers=3")
 if len(third["observations"].([]any))!=0||len(third["series"].([]any))!=0 {t.Fatalf("third: %#v",third)}
 for _,raw:=range []string{"1","51","-1","2.5","02","bad"}{
  w:=httptest.NewRecorder()
  (&server{}).observerAnalytics(w,httptest.NewRequest("GET","/api/admin/observer/observations?min_observers="+raw,nil),adminSession{role:"admin"})
  if w.Code!=400 {t.Fatalf("invalid threshold %s: %d",raw,w.Code)}
 }
}

func TestObserverAbsoluteReplayWindow(t *testing.T) {
 db,s:=fixture(t)
 suffix,_:=randomHex(4)
 observer:="replay-window-"+suffix
 now:=time.Now().UTC().Truncate(time.Second)
 for _,offset:=range []time.Duration{-4*time.Hour,-3*time.Hour,-2*time.Hour,-time.Hour}{
  if _,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes)
   VALUES(?, 'HE', ?, ?, ?, 2)`,observer,"meshcore/HE/"+observer+"/packets",now.Add(offset),make([]byte,32));err!=nil{t.Fatal(err)}
 }
 from,to:=now.Add(-3*time.Hour).Format(time.RFC3339),now.Add(-2*time.Hour).Format(time.RFC3339)
 w:=httptest.NewRecorder()
 s.observerAnalytics(w,httptest.NewRequest("GET","/api/admin/observer/observations?hours=1&observer="+observer+"&region=HE&history_from="+from+"&history_to="+to,nil),adminSession{role:"admin"})
 if w.Code!=200{t.Fatalf("%d %s",w.Code,w.Body.String())}
 var body struct{Observations []observerObservation `json:"observations"`; Series []observerSeriesPoint `json:"series"`}
 if err:=json.Unmarshal(w.Body.Bytes(),&body);err!=nil{t.Fatal(err)}
 if len(body.Observations)!=2||len(body.Series)!=0||body.Observations[0].ReceivedAt!=to||body.Observations[1].ReceivedAt!=from{t.Fatalf("%+v",body)}
 for _,query:=range []string{"history_from="+from,"history_from="+to+"&history_to="+from,"history_from=2020-01-01T00:00:00Z&history_to="+to,"history_from="+from+"&history_to="+now.Add(time.Hour).Format(time.RFC3339),"history_from="+from+"&history_from="+from+"&history_to="+to}{
  w=httptest.NewRecorder()
  (&server{}).observerAnalytics(w,httptest.NewRequest("GET","/api/admin/observer/observations?"+query,nil),adminSession{role:"admin"})
  if w.Code!=400{t.Fatalf("invalid range %s: %d",query,w.Code)}
 }
}

func TestSignedAdvertRejectsControlCharactersInName(t *testing.T){
 pub,priv,err:=ed25519.GenerateKey(rand.Reader);if err!=nil{t.Fatal(err)}
 for _,name:=range []string{"test\x00name","test\x07name","test\x08name","test\x0bname","test\x0cname","test\x0ename","test\x1fname","test\x7fname","test\tname","PEAK🌳"}{
  payload:=make([]byte,101+len(name));copy(payload[:32],pub);payload[100]=0x82;copy(payload[101:],name)
  signed:=append(append([]byte{},payload[:36]...),payload[100:]...);copy(payload[36:100],ed25519.Sign(priv,signed))
  meta,ok:=packetHeaderMetadata(append([]byte{0x12,0},payload...))
  if name=="PEAK🌳"{if !ok||meta.AdvertName!=name||meta.AdvertVerified==nil||!*meta.AdvertVerified{t.Fatal("valid signed Unicode name rejected")}}else if ok{t.Fatalf("invalid control character accepted in signed public ADVERT name %q",name)}
 }
}
