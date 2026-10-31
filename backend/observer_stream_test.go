package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
)

func TestObserverStreamRequiresAdminSessionBeforeUpgrade(t *testing.T) {
	_, s := fixture(t)
	for _, origin := range []string{s.origin, "https://evil.example"} {
		req := httptest.NewRequest("GET", "/api/admin/observer/stream", nil)
		req.Header.Set("Origin", origin)
		w := httptest.NewRecorder()
		s.handler().ServeHTTP(w, req)
		expected := http.StatusUnauthorized
		if origin != s.origin {
			expected = http.StatusForbidden
		}
		if w.Code != expected {
			t.Fatalf("origin=%q: got %d, want %d", origin, w.Code, expected)
		}
	}
}

func TestObserverStreamAuthenticatedAndRevokedWithoutIdleRefresh(t *testing.T) {
	db, s := fixture(t)
	suffix, _ := randomHex(8)
	email := "stream-" + suffix + "@example.invalid"
	if err := bootstrapAdmin(db.db, email, "an unused long secret for this test"); err != nil {
		t.Fatal(err)
	}
	var adminID uint64
	if err := db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?", email).Scan(&adminID); err != nil {
		t.Fatal(err)
	}
	token, _ := randomHex(32)
	csrf, _ := randomHex(32)
	if _, err := db.db.Exec(`INSERT INTO admin_sessions
		(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at)
		VALUES(?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))`,
		digest(token), adminID, digest(csrf)); err != nil {
		t.Fatal(err)
	}
	// A session's last-seen timestamp is not refreshed by the streaming
	// loop, so an abandoned tab cannot keep a privileged session alive.
	live, err := observerStreamSessionLive(t.Context(), db.db, digest(token))
	if err != nil || !live {
		t.Fatalf("expected active session, got %v %v", live, err)
	}

	ts := httptest.NewServer(s.handler())
	defer ts.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	headers := http.Header{}
	headers.Set("Origin", s.origin)
	headers.Set("Cookie", adminCookie+"="+token)
	ws, _, err := websocket.Dial(ctx, "ws"+strings.TrimPrefix(ts.URL, "http")+
		"/api/admin/observer/stream", &websocket.DialOptions{HTTPHeader: headers})
	if err != nil {
		t.Fatal(err)
	}
	defer ws.CloseNow()

	_, first, err := ws.Read(ctx)
	if err != nil || !strings.Contains(string(first), `"kind":"connected"`) {
		t.Fatalf("stream handshake: %s %v", first, err)
	}
	hashBytes, _ := hex.DecodeString(strings.Repeat("ab", 32))
	_, err = db.db.Exec(`INSERT INTO observer_observations
		(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,rssi,snr,raw_bytes)
		VALUES('stream-obs','HE','meshcore/HE/stream-obs/packets',UTC_TIMESTAMP(6),?,2,1,-101.5,3.5,42)`,
		hashBytes)
	if err != nil {
		t.Fatal(err)
	}
	_, message, err := ws.Read(ctx)
	if err != nil {
		t.Fatalf("stream event: %v", err)
	}
	var parsed observerStreamMessage
	if err := json.Unmarshal(message, &parsed); err != nil {
		t.Fatal(err)
	}
	if parsed.Kind != "observation" || parsed.ObserverID != "stream-obs" ||
		parsed.Region != "HE" || parsed.Fingerprint != strings.Repeat("ab", 8) {
		t.Fatalf("unexpected observer event: %+v", parsed)
	}
	if strings.Contains(string(message), "meshcore/HE/") ||
		strings.Contains(string(message), "\"raw\"") ||
		strings.Contains(string(message), "\"payload\"") {
		t.Fatalf("stream sent private/raw fields: %s", message)
	}

	_, err = db.db.Exec("UPDATE admin_accounts SET role='auditor' WHERE id=?", adminID)
	if err != nil {
		t.Fatal(err)
	}
	live, err = observerStreamSessionLive(t.Context(), db.db, digest(token))
	if err != nil || live {
		t.Fatalf("downgraded account still authorized: live=%v err=%v", live, err)
	}
	// The next server-side poll must close the privileged socket.
	_, _, err = ws.Read(ctx)
	if err == nil {
		t.Fatal("privileged stream stayed open after role downgrade")
	}
}

func TestObserverStreamBatchIsBoundedAndContainsNoRawPacket(t *testing.T) {
	db, _ := fixture(t)
	fingerprint := make([]byte, 32)
	for i := range fingerprint {
		fingerprint[i] = byte(i)
	}
	_, err := db.db.Exec(`INSERT INTO observer_observations
	(observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes)
	VALUES('privacy-test','HE','secret-topic',UTC_TIMESTAMP(6),?,7)`, fingerprint)
	if err != nil {
		t.Fatal(err)
	}
	var cursor uint64
	if err := db.db.QueryRow("SELECT COALESCE(MAX(id),0) FROM observer_observations").Scan(&cursor); err != nil {
		t.Fatal(err)
	}
	events, err := readObserverStreamBatch(t.Context(), db.db, cursor-1, 500)
	if err != nil || len(events) != 1 {
		t.Fatalf("bounded read: %d %v", len(events), err)
	}
	encoded, err := json.Marshal(events[0])
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(encoded), "secret-topic") ||
		strings.Contains(string(encoded), "payload") ||
		strings.Contains(string(encoded), "raw_hex") {
		t.Fatalf("private field leaked: %s", encoded)
	}
	// The missing session must deny access independently of the database state.
	ok, err := observerStreamSessionLive(t.Context(), db.db, "invalid")
	if ok || err != nil {
		t.Fatalf("unknown session authorized: %v %v", ok, err)
	}
}

func TestObserverBackfillStartUsesPersistedRowsNotNumericIDDistance(t *testing.T) {
 const high uint64=18446744073709551600
 for _,tc:=range []struct{requested,first,want uint64}{
  {80,100,99},  // Old ID subtraction would silently discard sparse rows.
  {99,100,99},
  {110,100,110},
  {1,0,1},     // Fewer than 5,000 persisted rows: no replay clamp.
  {0,1,0},
  {1,high,high-1},
  {high,high,high},
 }{
  if got:=observerBackfillStart(tc.requested,tc.first);got!=tc.want{
   t.Errorf("observerBackfillStart(%d,%d)=%d; want %d",tc.requested,tc.first,got,tc.want)
  }
 }
}

func TestObserverStreamNeverWrapsOutOfRangeWireMetadata(t *testing.T){
 db,_:=fixture(t)
 fingerprint:=sha256.Sum256([]byte("stream-wire-overflow-"+t.Name()))
 result,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,
   packet_version,packet_type,route_type,hash_size,hop_count,trace_tag,raw_bytes)
  VALUES('stream-overflow','HE','internal',UTC_TIMESTAMP(6),?,300,2,1,300,300,4294967296,40)`,
  fingerprint[:])
 if err!=nil{t.Fatal(err)}
 id,err:=result.LastInsertId()
 if err!=nil{t.Fatal(err)}
 if id<1{t.Fatal("invalid inserted observation ID")}
 entries,err:=readObserverStreamBatch(t.Context(),db.db,uint64(id-1),48)
 if err!=nil{t.Fatal(err)}
 if len(entries)!=1{t.Fatalf("expected one persisted observation, got %d",len(entries))}
 item:=entries[0]
 if item.PacketVersion!=nil||item.HashSize!=nil||item.HopCount!=nil||item.TraceTag!=nil {
  t.Fatalf("invalid SQL values were silently cast to valid wire fields: %+v",item)
 }
 if item.ID!=strconv.FormatInt(id,10){
  t.Fatalf("observation ID was rounded: %s, want %d",item.ID,id)
 }
}
